---
name: shopping-live-qa
description: Estrategia de pruebas y QA para Shopping Live (pytest-django en bk-shop, pruebas de concurrencia de stock, pruebas de la web con ESLint/build y E2E). Úsala al escribir o ejecutar tests, al definir criterios de aceptación de una historia, antes de un merge, o cuando el usuario pida QA, pruebas o cobertura.
---

# QA — Shopping Live

## 1. Estado actual (medido 2026-11-28)

| Componente | Tests | Chequeo que sí corre hoy |
|---|---|---|
| bk-shop | **0 tests** (pytest está en requirements, sin `pytest.ini` ni carpeta de tests) | `manage.py check` OK |
| bk-login | `custom_auth/tests.py` (3 casos según backlog) | no corrió aquí: falta `.env` (`SECRET_KEY`) |
| bk-notificaciones | `notificaciones/tests.py` | `manage.py check` requiere `INTERNAL_SERVICE_TOKEN` |
| ft-shop-web | **ningún test runner** | `npm run lint` (1 error) y `npm run build` OK |
| ft-shop-app | carpeta vacía | nada |

Conclusión: **no hay red de seguridad**. Cualquier cambio de stock, reservas o permisos puede romperse
sin que nada lo note. El QA inicial debe crear esa red en bk-shop antes de escribir más lógica.

## 2. Pirámide para este proyecto

1. **Unitarias de services** (lo más valioso): reglas R2.x, R3.1, R3.5, R4.x. Sin HTTP, sin red.
2. **Integración de API** con `APIClient` de DRF: permisos, validación, formato de respuesta
   (`status`/`message`/`code`) y cabeceras de seguridad.
3. **Concurrencia de stock** (R2.8): N hilos o transacciones compitiendo por la última unidad.
   Debe quedar exactamente 1 reserva exitosa. Corre contra PostgreSQL real, no SQLite.
4. **Web**: ESLint + build en CI; luego Vitest para lógica pura y Playwright para flujos críticos.
5. **E2E de compra** (cuando exista): buscar → apartar → pagar (sandbox de pasarela) → orden confirmada.

## 3. Configurar pytest en bk-shop (primer paso recomendado)

Crear `bk-shop/pytest.ini`:

```ini
[pytest]
DJANGO_SETTINGS_MODULE = shopping_live.settings
python_files = tests.py test_*.py *_tests.py
addopts = -ra --strict-markers
```

Estructura por app: `tiendas/tests/test_services.py`, `tiendas/tests/test_api.py`.

Ejecución (PostgreSQL local, ver `.env.example`):

```powershell
cd "...\Shopping Live\bk-shop"
& "C:\Users\Usuario\.venvs\shopping-qa\Scripts\python.exe" -m pytest -q
```

> El venv de QA solo tiene las herramientas de lint y pytest. Para correr Django hacen falta las
> dependencias de `requirements.txt`: instalarlas en ese mismo venv (`pip install -r requirements.txt`).

## 4. Casos mínimos que deben existir antes de la primera release

**Tiendas (ya implementado, sin cobertura):**
- [ ] Un usuario autenticado NO puede modificar una tienda de la que no es propietario (hoy falla: SL-S01).
- [ ] Un propietario NO puede poner `estado=activa` por API (hoy falla: SL-S02).
- [ ] Crear tienda vía API crea `PerfilTienda` propietario (hoy el `ModelViewSet` no lo hace: revisar).
- [ ] Slug único al crear con el mismo nombre (`TiendaService._slug_unico`).
- [ ] Anónimo puede leer tiendas activas, no borradores.

**Stock (cuando exista):**
- [ ] Reservar la última unidad: exactamente una reserva gana bajo concurrencia.
- [ ] Reserva vencida libera stock; pago tardío de reserva vencida se rechaza.
- [ ] La tienda no puede bajar stock por debajo de lo reservado.
- [ ] Límite por comprador (R2.10) se respeta.

**Pagos (cuando exista):**
- [ ] Webhook con firma inválida → 400 y sin cambio de estado.
- [ ] Mismo webhook dos veces → una sola confirmación (idempotencia).
- [ ] Pago confirmado sobre reserva expirada → no crea orden y registra el caso para revisión.

**Respuestas de error:**
- [ ] Todo error de negocio sale por `ResponseBuilder` con `status: error` y `code`.
- [ ] Ningún error expone `str(e)` ni traza.

## 5. Criterio de "terminado" para un cambio

1. Tests nuevos para la regla que cambia (no solo para el caso feliz).
2. `pytest` en verde en `bk-shop`.
3. Lint de [[shopping-live-lint]] sin errores en lo tocado.
4. Si toca auth, permisos o pagos: checklist de [[shopping-live-seguridad]].
5. Si cambia una regla de negocio: `bitacora/reglas.md` actualizado (versión y tabla de historial)
   y entrada en `bitacora/bitacora.md` con fecha.

## 6. Pipeline

`bk-shop/.github/workflows/ci-cd.yml` llama al pipeline central `EcosistemaUNP/cicd-workflows`
con `settings: sgai.settings` y `base-datos: postgis`. Ambos valores son incorrectos para Shopping Live
(`shopping_live.settings`, PostgreSQL). Corregirlos antes de confiar en el CI.

Relacionadas: [[shopping-live-flujos]], [[shopping-live-lint]], [[shopping-live-seguridad]].
