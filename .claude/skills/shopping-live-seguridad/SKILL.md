---
name: shopping-live-seguridad
description: Revisión de ciberseguridad para Shopping Live (bk-shop, ft-shop-web, ft-shop-app, bk-login, bk-notificaciones). Úsala al tocar auth, permisos, endpoints, pagos, tiendas, secretos, CORS, headers, dependencias o cuando el usuario pida revisar seguridad.
---

# Seguridad — Shopping Live

Úsala antes de cerrar cualquier cambio que toque **autenticación, autorización, datos de tienda,
pagos, secretos o endpoints públicos**. Base normativa: `bitacora/reglas.md` (sección 8 anti-fraude)
y `bk-login/claude.md` (criterios vigentes y numeración de hallazgos).

## 1. Checklist por cambio

- [ ] **Autorización por objeto.** Todo ViewSet que lea o escriba datos de tienda declara
      `permission_classes` explícitos y filtra por `PerfilTienda` del usuario. `IsAuthenticatedOrReadOnly`
      solo NO basta: cualquier usuario autenticado podría modificar la tienda de otro.
- [ ] **Campos sensibles de solo lectura.** `estado` (activa/suspendida), `tema` (solo por flujo
      controlado), `slug`, dueño, montos y estados de orden/pago NUNCA se aceptan del cliente en un PATCH
      genérico. Cambian por services con reglas (R3.1: aprobación de la plataforma).
- [ ] **Sin secretos en código, logs ni respuestas.** Nunca imprimir valores de `.env`, `SECRET_KEY`,
      `X-Internal-Token`, códigos de recuperación ni tokens. Al revisar `.env`, mostrar solo nombres de clave.
- [ ] **Entrada validada en el serializer**, no en la vista. Nada de `request.data` directo a `Model.objects`.
- [ ] **Errores sin detalle interno.** No devolver `str(e)` ni trazas al cliente (ver backlog bk-login 0.2).
- [ ] **Cabeceras y transporte.** `ResponseBuilder` ya aplica `nosniff`, `X-Frame-Options: DENY`,
      `Cache-Control: no-store`. En prod: HTTPS, HSTS, cookies `Secure` (ver `settings.py` líneas ~228-240).
- [ ] **CORS.** Orígenes explícitos vía `CORS_ORIGINS`. Nunca `CORS_ALLOW_ALL_ORIGINS=True` fuera de local.
- [ ] **Rate limiting donde corresponde.** Login, 2FA, recuperación y webhooks de pago SÍ llevan límite
      en la vista. El gateway NO lo lleva (decisión de diseño, bk-login backlog 2.4).
- [ ] **Pagos (R4.x).** Referencia única por pago, conciliación contra la pasarela, **verificar firma
      del webhook**, idempotencia (el mismo evento dos veces no confirma dos veces). Nunca guardar datos
      de tarjeta. Sin split de pagos (R4.3).
- [ ] **Auditoría (R8.4).** Cada venta registra quién vendió, qué, a quién y guía de envío.
- [ ] **Dependencias.** `pip-audit -r requirements.txt` y `npm audit --omit=dev` sin hallazgos altos.

## 2. Herramientas (ya instaladas en `C:\Users\Usuario\.venvs\shopping-qa`)

```powershell
$V = "C:\Users\Usuario\.venvs\shopping-qa\Scripts"
& "$V\bandit.exe" -q -r . -x ./tiendas/migrations            # SAST Python (desde bk-shop)
& "$V\pip-audit.exe" -r requirements.txt --progress-spinner off
npm audit --omit=dev --audit-level=high                       # desde ft-shop-web
```

Django: `DEBUG=False py manage.py check --deploy` (con `ENVIRONMENT=prod` las advertencias HSTS/cookies
deben desaparecer; si no, la configuración de prod no está activa).

## 3. Hallazgos abiertos conocidos (línea base 2026-11-28)

| ID propuesto | Dónde | Severidad | Qué |
|---|---|---|---|
| SL-S01 | `bk-shop/tiendas/apiviews/tienda_api.py` | **Crítica** | `TiendaViewSet` sin permisos por objeto: cualquier autenticado edita/borra cualquier tienda. |
| SL-S02 | `bk-shop/tiendas/serializers/tienda.py` | **Crítica** | `estado` escribible: una tienda se puede auto-activar sin aprobación (viola R3.1). |
| SL-S03 | `bk-shop/requirements.txt` | Alta | `pillow==11.0.0` con 71 avisos de pip-audit (fix en 13.0.0). `djangorestframework==3.15.2` con 5 avisos, `requests`, `daphne`, `python-dotenv`. |
| SL-S04 | `bk-shop/.github/workflows/ci-cd.yml` | Media | `settings: sgai.settings` y `base-datos: postgis`: el módulo ya se llama `shopping_live` y la bitácora dice que no hay PostGIS. El pipeline de seguridad no corre contra el proyecto real. |
| SL-S05 | `bk-shop` (sin `AUTH_USER_MODEL`) | Alta | No hay modelo de usuario ni auth de compradores/tiendas definidos. Se decide antes de habilitar pagos. |
| SL-S06 | `bk-shop/utils/logger_generico.py:50` | Baja | `try/except/pass` (bandit B110). Loguear la excepción. |
| SL-S07 | `bk-login/users/view/roles.py:360` | Media | MD5 sin `usedforsecurity=False` (bandit B324). Confirmar que no es para contraseñas. |

Al cerrar un hallazgo, la numeración sigue la convención de `bk-login/claude.md` para ese repo
(`HALLAZGO-<letra>`). Para Shopping Live usar el prefijo `SL-S##` hasta definir una convención propia.

## 4. Reglas que no se negocian

- No se publican ni copian credenciales, ni siquiera parciales (ni en la bitácora).
- `bk-login` es código compartido del ecosistema UNP: cambios de auth allí van por su backlog, no
  desde Shopping Live.

## 5. Reutilizar código de bk-login (condiciones antes de cualquier copia)

El equipo decidió reutilizar bk-login como base de autenticación, **adaptándolo** a Shopping Live.
Riesgo real: copiar código institucional sin autorización puede ser plagio o incumplir la propiedad
del código. Antes de usar cualquier pieza:

1. **Autorización escrita** del dueño del código (UNP / EcosistemaUNP) para reutilizarlo en Shopping Live.
   Sin eso, no se copia nada. Dejar la autorización guardada en el repo (`docs/` o `bitacora/`).
2. **Trazabilidad:** un `NOTICE.md` en `bk-shop` o `bk-auth` que diga qué archivos vienen de bk-login,
   de qué commit, y quién autorizó.
3. **Reescritura de identidad:** quitar nombres, textos, dominios, logos, correos y referencias UNP
   (`Protección`, `EcosistemaUNP`, `unp.gov.co`, plantillas de correo de la UNP). Cambiar nombres de módulo
   a `shopping_live`/`auth` según la arquitectura propia.
4. **Sin secretos heredados:** ni claves, ni `.env`, ni URLs de Entra ID/Office de la UNP. Shopping Live
   tiene su propio tenant o su propio login.
5. **Adaptar, no copiar a ciegas:** quitar lo que no aplica (Novasoft, ProtecDoc, gateway de la UNP) y
   aplicar las correcciones del backlog de bk-login antes de reutilizar, no después.
6. Confirmar con asesoría legal (R8.5) antes de publicar el repositorio.
- Antes de desplegar, rotar cualquier secreto que haya estado en git. Ya hay un `.env.example` versionado
  y `.env` está ignorado: mantener eso.

Relacionadas: [[shopping-live-flujos]] (reglas de negocio que la seguridad protege), [[shopping-live-qa]].
