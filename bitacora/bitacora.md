# Bitácora Shopping Live

Diario de lo que se hace, por días. Cada día: qué hicimos, qué se decidió y qué sigue.
Los detalles de negocio viven en `reglas.md` y los técnicos en `arquitectura.md`.

---

## 2026-09-18

- Se pasó la idea original de `reglas.txt` a `reglas.md` y se estructuró.
- Se definió el stack y la arquitectura inicial (ver `arquitectura.md`).
- Se cerraron las reglas de negocio con el equipo (ver `reglas.md` v2.0). Decisiones clave:
  una tienda por persona, sin split de pagos (pago directo a la tienda), tiempos de reserva
  configurables por la tienda, envío incluido en el precio, control riguroso de tiendas (anti-fraude).
- Se ordenó la documentación en 3 archivos: `bitacora.md`, `arquitectura.md`, `reglas.md`.

**Pendiente / siguiente paso:**
- Definir dónde vivirá el código (fuera de OneDrive institucional) y la cuenta de GitLab.
- Arrancar Fase 0: estructura del proyecto en local (Docker: Django + Postgres + Redis) + repo GitLab.

---

## 2026-10-17

Arranque de Fase 0: montaje de las bases de los proyectos a partir de repos de referencia del ecosistema UNP (clonados temporalmente fuera de OneDrive para evitar el problema de archivos "solo nube").

**Estructura de carpetas definida en Shopping Live:**
- `bk-login/`  → backend de autenticación (base bk-login; se ampliará a multi-proveedor, no solo Microsoft).
- `bk-shop/`   → backend de negocio multitienda (sirve a web y móvil con la misma API).
- `bk-notificaciones/` → backend de notificaciones (pendiente de limpieza/renombrado).
- `ft-shop-web/` → frontend web (React + Vite) para empresas/negocios y admin. Antes `ft-shop`.
- `ft-shop-app/` → frontend móvil (React Native + Expo) para compradores. Carpeta nueva, por iniciar.

**Decisión de arquitectura confirmada:** dos mundos de cliente (web empresas/admin y móvil
compradores), UN solo backend `bk-shop`. La lógica de negocio vive en la capa `services/` de cada
app y la comparten ambos clientes; lo que cambia por cliente son vistas/serializers, no el negocio.
Móvil = React Native + Expo.

**Trabajo hecho en `bk-shop` (base: bk-sgai, limpiada a fondo):**
- Eliminados los 15 módulos de negocio de la UNP (almacen, contabilidad, contratacion, etc.).
- Core Django renombrado `sgai/` → `shopping_live/` (settings, urls, wsgi, asgi, db_routers).
- `settings.py` reescrito para Shopping Live: una sola base PostgreSQL (multitienda por aislamiento
  lógico), Redis (cache + Channels), Celery, DRF + SimpleJWT, CORS, drf-spectacular. Sin PostGIS,
  Fernet, GDAL ni el middleware perimetral de token interno del ecosistema viejo.
- `requirements.txt` depurado al stack de la bitácora (de ~110 paquetes a ~30).
- Nuevo paquete `core/` UNIVERSAL (clave para no repetir código): `ResponseBuilder`,
  `exceptions` de negocio, `BaseService`, `BaseViewSet`.
- `utils/` reducido a helpers genéricos (logger, paginación, imagen64, dias_nohabiles).
- Primera app de negocio como PATRÓN CANÓNICO: `tiendas/` con la convención completa
  (models/ serializers/ services/ apiviews/ + admin + urls). Modelos `Tienda` y `PerfilTienda`
  (multitienda, tema por configuración). Migración 0001 generada y validada.
- Verificado: `python manage.py check` → sin errores. Dependencias instaladas en el Python global.
- Añadidos `.env.example` y `.env` de desarrollo.

**Pendiente / siguiente paso:**
- Crear las siguientes apps de negocio siguiendo el patrón de `tiendas/`: `catalogo` (Producto,
  VarianteProducto, stock), `ordenes`, `pagos` (capa adaptador de pasarela), `lives`, `chat` (WebSocket).
- Definir la app de autenticación de Shopping Live (web+admin y compradores) — revisar si se reutiliza
  bk-login o se arma propia.
- Limpiar y renombrar `bk-notificaciones`.
- Inicializar `ft-shop-app` (Expo) y revisar/limpiar `ft-shop-web`.
- Levantar PostgreSQL local (Docker) para poder correr migraciones reales y `runserver`.

---

## 2026-11-28

Auditoría general del proyecto y creación de skills de trabajo (`.claude/skills/`):
`shopping-live-seguridad`, `shopping-live-lint`, `shopping-live-flujos`, `shopping-live-qa`.

**Hallazgos (línea base medida, sin cambios de código):**
- **Crítico:** `TiendaViewSet` no define permisos por objeto y el serializer deja escribir `estado`.
  Cualquier usuario autenticado puede editar o borrar tiendas ajenas y auto-activarse (viola R3.1).
- **Crítico de proceso:** bk-shop no tiene ningún test. Pytest está en requirements pero sin configuración.
- **Pipeline:** `ci-cd.yml` apunta a `sgai.settings` y `postgis`; ambos son incorrectos para Shopping Live.
- **Dependencias:** `pillow==11.0.0` tiene 71 avisos (fix en 13.0.0); `djangorestframework==3.15.2` tiene 5.
- **Lint:** bk-shop limpio en errores (`E9,F`). ft-shop-web: 1 error (`AdminFlorestaPage.tsx:1825`) y 434 warnings;
  build OK. bk-notificaciones: 9 errores de pyflakes. bk-login: 334.
- **Conflicto de reglas:** R3.5 (una tienda por persona) no está reflejado en `PerfilTienda`.
- **ft-shop-app:** carpeta vacía.
- **ft-shop-web:** es la app de almacén UNP (`/sg/gag/...`). No tiene pantallas de Shopping Live.
- **bk-shop sin `AUTH_USER_MODEL`:** no hay autenticación de compradores ni de tiendas definida.

**Decisiones:** ninguna de implementación. Las herramientas de QA quedan en un venv fuera del proyecto
(`C:\Users\Usuario\.venvs\shopping-qa`).

**Pendiente / siguiente paso (propuesto):**
- Corregir SL-S01 y SL-S02 antes de cualquier otro avance en tiendas.
- Configurar `pytest` en bk-shop y escribir los casos de la skill de QA.
- Corregir `ci-cd.yml` (módulo de settings y base de datos).
- Decidir modelo de usuario y auth (SL-S05) y la regla de una tienda por persona.

**Addendum 2026-11-28 (decisiones del equipo):**
- **R3.5 confirmada: una tienda por persona.** Aplicada en BD (`unica_tienda_por_propietario`, migración 0002, escrita a mano porque `makemigrations` requiere PostgreSQL activo).
- **bk-login se reutiliza, adaptado.** Condición previa: autorización escrita del dueño del código, `NOTICE` de origen y reescritura de identidad UNP. Ver skill `shopping-live-seguridad` §5.
- **Entorno de diseño:** `packages/tokens` (fuente única de tokens) y `packages/ui-web` (librería + vitrina). Paleta propuesta en `packages/tokens/PALETA.md`, pendiente de aprobación. Skill `shopping-live-diseno`.

**Addendum 2026-11-28 (tarde): login local por rol**
- Auth propia en `bk-shop/cuentas/` (no se reutilizó bk-login: sus settings apuntan a bases PostGIS de la UNP). Roles: comprador (base), vendedor (propietario de una tienda), admin (`is_staff`). JWT con SimpleJWT.
- **SL-S01 y SL-S02 corregidos en código:** el vendedor solo edita su tienda y no puede cambiar `estado`; la aprobación es acción exclusiva de admin (`POST /tiendas/<slug>/aprobar/`). Queda pendiente cubrirlo con tests automáticos.
- Base de desarrollo: PostgreSQL local en el puerto **5433** (no el 5432, que ya usa otra instalación). Se pasa con `DATABASE_PORT=5433`.
- Datos demo solo locales: `python manage.py seed_demo`.
- Pantalla de acceso de prueba en `packages/ui-web` (`/acceso.html`), con vistas por rol.

**Addendum 2026-11-28 (noche): live, tiempo real y estrés**
- **Regla de producto:** solo se compra dentro de un live activo (`SIN_LIVE` fuera de transmisión). Un live por tienda (R3.3, restricción en BD). Solo tiendas aprobadas transmiten (R3.1).
- **Tiempo real:** WebSocket de solo lectura por tienda (`/ws/tiendas/<slug>/live/`). Los eventos no llevan datos personales. El REST sigue siendo la fuente de verdad. Medido: el vendedor ve un apartado del comprador en ~300–500 ms.
- **Seguridad:** límites de login por cuenta (10/min) y por IP (60/min). La versión anterior, solo por IP, bloqueaba a usuarios que comparten red. Dependencias corregidas hasta `pip-audit`: "No known vulnerabilities found".
- **Estrés (40 compradores, 300 unidades, 400 intentos):**
  - 1.ª corrida: 285 OK, 115 errores 500. Causa: agotamiento de conexiones de PostgreSQL (`max_connections=100`) por conexiones persistentes por hilo. La invariante de stock se mantuvo (sin sobreventa).
  - 2.ª corrida (`max_connections=300`): 300 OK exactos, 100 rechazos 409, cero 500. Pagos 100/100. Invariante: 100 vendidas + 200 vigentes = 300.
- **Pendiente antes de producción:**
  - Latencia de apartar: p95 ~2 s bajo 40 compradores simultáneos sobre una misma variante (serialización por bloqueo de fila). Hay que perfilar y revisar.
  - El login cuesta CPU (PBKDF2 de Django). Una ráfaga de inicios de sesión satura el servidor. Evaluar Argon2 o reutilizar sesiones.
  - Pool de conexiones (pgbouncer) en producción. El servidor de desarrollo no es referencia de capacidad.
  - Límite de tasa para apartar (hoy no existe).
  - Probar la entrega de eventos de tiempo real con muchos suscriptores durante la carga (la medición de esa corrida no se completó).
- **Bug corregido:** finalizar live devolvía `activo: true`. Ahora depende del estado, con prueba de regresión.
- **Entorno local:** PostgreSQL 5433 con `max_connections=300`. Datos de prueba: 40 cuentas `stress01..40` y productos de carga en la tienda demo.
