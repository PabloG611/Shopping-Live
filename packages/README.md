# packages — diseño y componentes reutilizables de Shopping Live

Aquí vive lo que se escribe **una sola vez** y se usa en todas las apps.

```
packages/
├── tokens/        # Fuente única del diseño (colores, espacios, radios, tipografía, temas)
│   ├── tokens.json   ← EDITAR AQUÍ
│   ├── build.mjs     → genera dist/tokens.css (web) y dist/tokens.js (móvil)
│   └── PALETA.md     # paleta, roles y contrastes medidos
└── ui-web/        # Librería de componentes React + vitrina para revisarlos
    └── src/components/   ← un componente por archivo
```

## Ver el diseño corriendo (vitrina)

```powershell
cd "...\Shopping Live\packages\ui-web"
npm install          # solo la primera vez
npm run dev          # http://localhost:5173 — muestra TODOS los componentes y la paleta
npm run build        # verifica tipos y compila la librería
```

La vitrina se actualiza sola al guardar. Cambiar un token en `tokens.json` cambia el color en la
vitrina, en la web y (cuando se conecte) en la app móvil.

## Cómo usar la librería en una app

```tsx
// Hoy: ruta relativa al índice de la librería (el paquete aún no está publicado/linkeado)
import { Button, PriceTag, StockCounter } from "../../packages/ui-web/src";
// Estilos: importar una vez en la raíz de la app (aún no es paquete publicado;
// por ahora se usa ruta relativa a ui-web/src/styles/components.css y tokens/dist/tokens.css)
```

Regla: los apps importan **solo** desde `src/index.ts`, nunca de rutas internas.

## Agregar un componente nuevo

1. Crear `src/components/NombreComponente.tsx` (props tipados, clases `sl-*`).
2. Estilos en `src/styles/components.css`, usando **solo** variables `--sl-*`.
3. Exportarlo en `src/index.ts`.
4. Agregarlo a la vitrina (`src/showcase/Showcase.tsx`) en todas sus variantes.
5. `npm run build` en verde.

Ver la skill `shopping-live-diseno` para las reglas completas.
