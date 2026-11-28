# Servidor de desarrollo y pruebas de Shopping Live

Es un entorno para probar el sistema completo (web, API, live, tiempo real). **No es producción**:
los datos son de prueba, se pueden reiniciar cuando haga falta, y los usuarios demo sí se crean aquí.

Estado: **escrito pero no probado todavía**. Docker no está instalado en la máquina de desarrollo;
la primera construcción de las imágenes se hace en el servidor y se corrige allí.

## Qué se despliega (4 contenedores)

| Servicio | Imagen | Expone | Función |
|---|---|---|---|
| `postgres` | postgres:17 | nada (interno) | Base de datos |
| `redis` | redis:7 | nada (interno) | Caché y canales de tiempo real |
| `api` | construida de `deploy/api.Dockerfile` | nada (interno) | bk-shop, Daphne (HTTP + WebSocket) |
| `edge` | construida de `deploy/web.Dockerfile` | **80** | Web de compradores + nginx que reenvía `/api-shop` y `/ws` |

Solo el puerto 80 (y luego 443) queda abierto. Postgres, Redis y la API no son accesibles desde internet.

## Servidor recomendado (Hetzner)

- **Tipo:** Rendimiento regular (no "costo optimizado": tiene disponibilidad limitada).
- **Tamaño:** mínimo 4 vCPU y 8 GB de RAM.
- **Ubicación:** Ashburn o Hillsboro (Estados Unidos) tienen menos latencia desde Colombia que Helsinki.
- **Imagen:** Ubuntu 24.04.
- **Acceso:** clave SSH (no contraseña). Agregar tu clave pública al crear el servidor.
- **Firewall de Hetzner:** permitir 22 solo desde tu IP, 80 y 443 desde cualquiera. Nada más.

## Pasos en el servidor (cuando esté creado)

```bash
# 1. Docker
curl -fsSL https://get.docker.com | sh

# 2. Código (rama dev del repo limpio)
git clone -b dev https://github.com/PabloG611/Shopping-Live.git
cd Shopping-Live

# 3. Variables reales (generar secretos NUEVOS en el servidor)
cp deploy/.env.example deploy/.env
nano deploy/.env   # completar SECRET_KEY, DATABASE_PASSWORD, ALLOWED_HOSTS, CORS_ORIGINS

# 4. Levantar
docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build

# 5. Migrar y cargar datos de prueba (usuarios demo y catálogo)
docker compose -f deploy/docker-compose.yml --env-file deploy/.env run --rm api python manage.py migrate
docker compose -f deploy/docker-compose.yml --env-file deploy/.env run --rm api python manage.py seed_demo

# 6. Verificar
curl -I http://IP_DEL_SERVIDOR/            # 200, la web
curl http://IP_DEL_SERVIDOR/api-shop/lives/activos/   # JSON
```

## Lo que sí hay que cuidar aunque sea de pruebas

- **Secretos propios:** `SECRET_KEY` y `DATABASE_PASSWORD` generados en el servidor, nunca los de tu máquina.
- **Firewall:** solo 22 (tu IP), 80 y 443. Postgres, Redis y la API no se exponen.
- **Acceso:** no compartir la IP abierta a cualquiera. Si el equipo entra desde fuera, mejor restringir por IP en el firewall.
- **Usuarios demo:** `seed_demo` sí se puede correr aquí (es el entorno para eso). Las contraseñas demo son públicas en el código, así que no usar datos reales.

## Pendiente (para pruebas, opcional)

- Dominio y HTTPS: útil para probar cookies y el comportamiento real del navegador, no es obligatorio.
- Tareas programadas para expirar reservas: hoy se aplican al apartar; el comando existe.
- Proveedor de video y pasarela de pagos: se integran cuando los definan.
