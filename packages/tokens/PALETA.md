# Paleta de Shopping Live (PROPUESTA, pendiente de aprobación)

Fuente: `tokens.json`. No copiar valores a mano en ningún componente o pantalla: usar `--sl-*` (web)
o el objeto `theme` de `dist/tokens.js` (móvil).

## Intención
Compra en vivo: energía de "EN VIVO" (rojo-rosado), precio y oferta destacados (ámbar), neutros
oscuros para que el producto (la ropa) sea lo protagonista.

| Rol | Token | Hex | Uso |
|---|---|---|---|
| Marca / live | brand-500 | `#FF3B5C` | Indicador EN VIVO, precio en oferta (solo gráfico o texto grande). |
| Primario | brand-600 | `#D6294B` | Botones primarios. |
| Primario hover | brand-700 | `#B5173A` | Estado hover/pressed. |
| Oferta | accent-500 | `#FFB000` | Badges de descuento. Texto encima: ink-900. |
| Texto | ink-900 | `#101114` | Texto principal. |
| Texto secundario | ink-700 | `#4B5260` | Descripciones. |
| Texto terciario | ink-500 | `#6B7280` | Ayudas y metadatos (mínimo AA). |
| Superficie | ink-50 | `#F5F5F7` | Tarjetas y fondos de sección. |
| Éxito / alerta / error / info | status-* | ver tokens | Estados de pago, stock, validación. |

## Contraste (WCAG 2.2, medido)

| Combinación | Ratio | Nivel | Cuándo |
|---|---|---|---|
| Blanco sobre brand-600 | 4.91 | AA | Botón primario |
| Blanco sobre brand-700 | 6.67 | AA | Hover |
| brand-500 sobre blanco | 3.48 | **solo texto grande** | No usar para texto normal |
| ink-900 sobre accent-500 | 10.30 | AAA | Badge de oferta |
| ink-900 sobre blanco | 18.88 | AAA | Texto principal |
| ink-700 sobre blanco | 7.85 | AAA | Texto secundario |
| ink-500 sobre blanco | 4.83 | AA | Texto terciario (mínimo) |
| Blanco sobre status-success/warning/danger/info | 5.02 / 5.02 / 6.47 / 6.70 | AA | Badges de estado |
| brand-500 sobre fondo oscuro | 6.57 | AA | Dark mode |

## Reglas
1. Texto normal nunca en brand-500 sobre blanco (queda en 3.48).
2. Estado nunca se comunica solo por color: siempre texto o icono además del color.
3. Modo oscuro obligatorio: se define en `semantic.dark`, no con filtros.
4. Para cambiar la paleta: editar `tokens.json`, correr `npm run tokens` y volver a medir el contraste
   (script de referencia: ver skill `shopping-live-diseno`).
