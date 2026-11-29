#!/usr/bin/env bash
# Certificados HTTPS para el servidor de pruebas, SIN dominio.
# Crea una autoridad propia (CA) y un certificado del servidor con la IP pública en el nombre.
#
# - La CA se crea UNA sola vez. Si se regenera, los dispositivos que ya la instalaron dejan de confiar.
# - El certificado del servidor se vuelve a firmar solo si falta o si cambió la IP.
# - Las claves quedan en deploy/certs/ (ignorado por git). Solo ca.crt es público: los
#   dispositivos lo descargan desde http://IP/ca.crt para confiar en el servidor.
#
# Uso: bash deploy/gen-certs.sh [IP]   (sin IP, usa la IP pública de la interfaz principal)
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)/certs"
mkdir -p "$DIR"
cd "$DIR"

IP="${1:-$(ip -4 route get 1.1.1.1 2>/dev/null | awk '{for (i = 1; i <= NF; i++) if ($i == "src") print $(i + 1)}')}"
if [[ ! "$IP" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "No se pudo determinar una IP válida: '$IP'" >&2
  exit 1
fi

if [[ ! -f ca.key || ! -f ca.crt ]]; then
  echo "Creando autoridad de certificados de pruebas (CA)…"
  openssl req -x509 -newkey rsa:2048 -nodes -keyout ca.key -out ca.crt -days 3650 \
    -subj "/CN=Shopping Live - CA de pruebas" \
    -addext "basicConstraints=critical,CA:TRUE" \
    -addext "keyUsage=critical,keyCertSign,cRLSign" 2>/dev/null
fi

IP_ACTUAL=""
if [[ -f server.crt ]]; then
  IP_ACTUAL="$(openssl x509 -in server.crt -noout -ext subjectAltName 2>/dev/null | grep -o "IP Address:[0-9.]*" | head -1 | cut -d: -f2 || true)"
fi

if [[ ! -f server.crt || ! -f server.key || "$IP_ACTUAL" != "$IP" ]] || ! openssl x509 -in server.crt -noout -checkend 2592000 >/dev/null 2>&1; then
  echo "Firmando certificado del servidor para $IP…"
  openssl req -newkey rsa:2048 -nodes -keyout server.key -out server.csr -subj "/CN=$IP" 2>/dev/null
  printf "subjectAltName=IP:%s\nbasicConstraints=CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\n" "$IP" > ext.cnf
  # 397 días: iOS rechaza certificados de servidor de más de 825 días.
  openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial \
    -out server.crt -days 397 -sha256 -extfile ext.cnf 2>/dev/null
  rm -f server.csr ext.cnf ca.srl
fi

chmod 600 ca.key server.key
openssl verify -CAfile ca.crt server.crt >/dev/null
echo "Certificados listos en $DIR (IP $IP)."
