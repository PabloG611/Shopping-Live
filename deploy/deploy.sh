#!/usr/bin/env bash
# Despliegue del entorno de pruebas. Se ejecuta EN EL SERVIDOR (lo llama el workflow de GitHub).
# - Pone el código exactamente igual a origin/dev.
# - Reconstruye y levanta el stack. El .env NO se toca (está ignorado por git).
# - Aplica migraciones. Si algo falla, el script se detiene con error.
set -euo pipefail

RAIZ=/opt/shopping-live
COMPOSE="docker compose -f deploy/docker-compose.yml --env-file deploy/.env"

cd "$RAIZ"
git fetch --quiet origin dev
git reset --hard --quiet origin/dev

# Certificados HTTPS (solo se crean si faltan o cambió la IP; la CA se conserva).
bash deploy/gen-certs.sh

$COMPOSE up -d --build
$COMPOSE run --rm api python manage.py migrate --noinput

echo "Despliegue completado: $(git rev-parse --short HEAD)"
