---
name: shopping-live-diseno
description: Diseño visual y librería de componentes de Shopping Live (paleta, tokens, temas claro/oscuro, accesibilidad, vitrina de componentes). Úsala ANTES de escribir cualquier pantalla, botón, tarjeta, formulario o color en ft-shop-web o ft-shop-app, al proponer una paleta, o cuando haya que crear un componente nuevo que podría reutilizarse.
---

# Diseño y componentes — Shopping Live

## 1. Regla de oro: no duplicar, componer

Antes de escribir UI nueva, en este orden:

1. ¿Existe en `packages/ui-web/src/components/`? → **usarlo**.
2. ¿Existe algo parecido? → **extenderlo con una prop o variante**, no copiarlo.
3. ¿No existe? → **crearlo en `packages/`**, con su variante en la vitrina, y luego usarlo en la pantalla.
   Nunca se crea un componente "dentro de la pantalla" si se va a necesitar en otra.

Señales de que se está duplicando: dos archivos con el mismo `className` de botón, colores hex en un
`.tsx`, o `style={{ color: "#..." }}` en una pantalla.

## 2. Tokens: una sola fuente

- Fuente: `packages/tokens/tokens.json`. Se compila con `npm run tokens` (lo hacen `dev` y `build`).
- Web: variables `--sl-*` (`--sl-primary`, `--sl-space-4`, `--sl-radius-md`, …).
- Móvil (React Native): `packages/tokens/dist/tokens.js` → `theme.light.primary`, `space.4`, etc.
- Tema oscuro: `<html data-theme="dark">` (o `data-theme` en un contenedor).
- **Prohibido** en componentes y pantallas: hex, px sueltos para colores o espacios, nombres de color
  ("rojo"). Si falta un token, se agrega a `tokens.json`, no se improvisa.

## 3. Paleta (propuesta, pendiente de aprobación)

Detalle y contrastes en `packages/tokens/PALETA.md`. Resumen:

- **brand-500 `#FF3B5C`** — "EN VIVO" y precio en oferta.
- **brand-600 `#D6294B`** — botón primario (blanco sobre él: 4.91, AA).
- **accent-500 `#FFB000`** — badges de oferta (texto ink-900: 10.30, AAA).
- **ink** (`#0B0C0F` … `#F5F5F7`) — neutros; el producto es el protagonista.
- **status** — success `#15803D`, warning `#B45309`, danger `#B91C1C`, info `#1D4ED8`.

Para cambiar la paleta, se hace en `tokens.json` y se vuelve a medir (script abajo). Nunca cambiar
colores directamente en un componente.

## 4. Reglas de diseño (no negociables)

1. **Contraste WCAG AA mínimo** en todo texto. brand-500 sobre blanco NO sirve para texto normal (3.48).
2. **El estado nunca va solo por color**: texto o icono además del color (stock agotado, pago fallido).
3. **Foco visible** en todo elemento interactivo (`--sl-focus`).
4. **Etiquetas visibles** en formularios. El placeholder no reemplaza la etiqueta.
5. **Movimiento respetuoso**: animaciones se apagan con `prefers-reduced-motion` (ya aplicado a EN VIVO).
6. **Dinero siempre con formato local** (`PriceTag`, COP) y **envío incluido** (R6.2): nunca "+ envío".
7. **Stock visible y honesto** (R2.5): `StockCounter` muestra "Quedan N" y "Agotado"; nunca oculta el agotado.
8. **Mobile first** para compradores: la app es vertical tipo feed; la web de tiendas puede ser densa.

## 5. Componentes existentes

| Componente | Para qué | Variantes |
|---|---|---|
| `Button` | Acciones | primary, secondary, ghost, danger · sm/md/lg · loading · block |
| `Badge` | Estados y etiquetas | neutral, success, warning, danger, info, offer |
| `LiveBadge` | Indicador de live activo | — |
| `Card` | Contenedor | padding none/sm/md |
| `Input` | Campo con etiqueta, hint y error | — |
| `PriceTag` | Precio y precio tachado | moneda y locale |
| `StockCounter` | Disponibilidad en vivo | ok, low (≤ umbral), out |

Ejemplos de composición ya hechos en la vitrina: tarjeta de producto (`ProductCardDemo`).

## 6. Flujo de trabajo para una pantalla nueva

1. Dibujar la pantalla con componentes existentes; anotar lo que falta.
2. Crear lo que falta en `packages/ui-web` + variante en la vitrina.
3. Ver el resultado en `npm run dev` (`packages/ui-web`) en claro y oscuro.
4. Recién ahí, armar la pantalla en la app consumidora importando desde `src/index.ts`.
5. `npm run build` de `ui-web` y lint del proyecto consumidor en verde
   (ver [[shopping-live-lint]]).

## 7. Comandos

```powershell
cd "...\Shopping Live\packages\ui-web"
npm run dev        # vitrina en http://localhost:5173
npm run build      # tipos + build de la librería

cd "...\Shopping Live\packages\tokens"
node build.mjs     # regenera dist/tokens.css y dist/tokens.js
```

Verificar contraste de una combinación nueva (sin dependencias):

```js
// node -e "..." o guardar como archivo; ratio WCAG 2.x
const lum = h => [1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255)
  .map(c=>c<=0.03928?c/12.92:((c+0.055)/1.055)**2.4)
  .reduce((a,c,i)=>a+c*[0.2126,0.7152,0.0722][i],0);
const ratio=(a,b)=>{const[x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+0.05)/(y+0.05)};
console.log(ratio("#FFFFFF","#D6294B").toFixed(2)); // >= 4.5 texto normal, >= 3 texto grande
```

## 8. Límites de esta librería (honestos)

- Hoy es **web**. La app móvil (React Native) usará los mismos tokens, pero los componentes se
  escriben aparte (`Pressable`, `View`, no `button`/`div`). Se hará en `packages/ui-native`.
- No hay todavía paquete publicado: las apps importan por ruta relativa.
- La vitrina no reemplaza pruebas visuales: cuando el proyecto madure, agregar captura de pantalla
  automática (Playwright) por componente.

## 9. Origen del diseño: no copiar identidad ajena

`ft-shop-web` usa la librería `react-ecosistema-unp` y la identidad visual de la UNP. Shopping Live
**no hereda** colores, logos ni estilos de la UNP: su paleta sale de `tokens.json`. Tampoco se copian
estilos de otros proyectos del ecosistema sin revisión. Ver [[shopping-live-seguridad]] para la
regla sobre código reutilizado de bk-login (licencia y autoría).

Relacionadas: [[shopping-live-flujos]] (estados de stock y dinero), [[shopping-live-qa]] (vitrina como prueba visual).
