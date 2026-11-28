---
name: shopping-live-lint
description: Lint y calidad estática para Shopping Live. Úsala al escribir o revisar código Python (bk-shop, bk-login, bk-notificaciones) o TypeScript/React (ft-shop-web), antes de dar un cambio por terminado, o cuando el usuario pida lint, estilo o un chequeo de calidad.
---

# Lint — Shopping Live

Objetivo: que cada cambio pase lint **sin ruido nuevo**. Hay una línea base (lo que ya existe) y la
regla es no empeorarla. Nunca "arreglar" en masa sin revisar: en bk-login hay 334 avisos de pyflakes
y muchos vienen de `import *`, que requiere cuidado.

## 1. Herramientas

Venv de QA fuera del repo (no se versiona, no ensucia OneDrive):
`C:\Users\Usuario\.venvs\shopping-qa\Scripts\` → `ruff 0.8.6`, `bandit 1.8.0`, `pip-audit`, `pyflakes`, `pytest`.

Frontend: ESLint ya configurado en `ft-shop-web/eslint.config.js` (`npm run lint`).

## 2. Comandos

Python (desde la raíz del servicio, p. ej. `bk-shop`):

```powershell
$V = "C:\Users\Usuario\.venvs\shopping-qa\Scripts"
& "$V\ruff.exe" check . --select E9,F --exclude migrations        # errores reales (debe dar 0)
& "$V\ruff.exe" check . --select E,F,W,I,B,DJ --exclude migrations --statistics   # estilo, informativo
& "$V\ruff.exe" format --check . --exclude migrations            # formato, informativo
```

Frontend (desde `ft-shop-web`):

```powershell
npm run lint        # debe terminar con 0 errores
npm run build       # incluye tsc -b: el build es el chequeo de tipos real
```

## 3. Línea base medida (2026-11-28)

| Proyecto | Chequeo | Resultado |
|---|---|---|
| bk-shop | ruff `E9,F` | **0** (limpio) |
| bk-shop | ruff estilo | 35 E501 (línea larga), 4 W291, 4 W293, 3 I001, 3 W292, 1 S110 |
| bk-shop | bandit | 1 Low (B110 en `utils/logger_generico.py:50`) |
| bk-notificaciones | ruff `E9,F` | **9 errores** (5 auto-corregibles) |
| bk-login | ruff `E9,F` | **334 errores** (105 auto-corregibles, muchos por `import *`) |
| bk-login | bandit `-lll` | 1 MD5 en `users/view/roles.py:360` |
| ft-shop-web | eslint | **1 error**, 434 warnings |
| ft-shop-web | build (`tsc -b` + vite) | **OK** |

El error de ESLint está en `ft-shop-web/src/pages/AdminFlorestaPage.tsx:1825`:
`conteoInventarioCache` se reasigna durante el render (`react-hooks/globals`). Corrección sugerida:
moverlo a `useRef` o a estado, y actualizarlo dentro de un handler o `useEffect`.

Los 291 `no-explicit-any` son warnings deliberados (ver comentario en `eslint.config.js`). No
desactivarlos globalmente; bajarlos archivo por archivo al tocarlos.

## 4. Reglas de trabajo

1. **Cambios nuevos, cero errores.** Un archivo que se toca debe quedar sin errores de `E9,F`.
2. **Auto-fix solo sobre archivos que ya vas a tocar.** `ruff check --fix` sobre código ajeno
   genera diffs enormes que ensucian la revisión.
3. **Nada de `# noqa` ni `eslint-disable` sin motivo escrito en la misma línea.**
4. **Migraciones fuera del lint.** Son generadas; se excluyen siempre.
5. **Los `import *` de bk-login no se tocan en un cambio de otra cosa.** Se corrigen en un cambio dedicado.
6. **Antes de cerrar:** `ruff check --select E9,F` limpio en lo tocado + `npm run lint` sin errores +
   `npm run build` verde.

## 5. Configuración propuesta (pendiente de aprobar, no aplicada)

Para que el pipeline central corra lo mismo que local, proponer un `ruff.toml` en `bk-shop/`:

```toml
line-length = 100
target-version = "py311"
extend-exclude = ["*/migrations/*"]

[lint]
select = ["E9", "F", "W", "I", "B", "DJ", "S"]
ignore = ["E501"]   # se migra a 100 cols con el formatter, no con reglas
```

Relacionadas: [[shopping-live-seguridad]], [[shopping-live-qa]].
