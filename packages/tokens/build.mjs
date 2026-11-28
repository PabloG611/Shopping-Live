// Compila tokens.json a:
//   dist/tokens.css  -> variables CSS (web: shop-web y vitrina)
//   dist/tokens.js   -> objeto plano (móvil: app de compradores, React Native)
// Uso: node build.mjs   (o npm run build desde packages/tokens)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const tokens = JSON.parse(readFileSync(join(here, "tokens.json"), "utf8"));

// Resuelve referencias "{color.brand.600}" contra el propio árbol de tokens.
function resolve(value, root) {
  if (typeof value !== "string") return value;
  return value.replace(/\{([^}]+)\}/g, (_, path) => {
    const hit = path.split(".").reduce((node, key) => node?.[key], root);
    if (hit === undefined) throw new Error(`Token no encontrado: {${path}}`);
    return resolve(hit, root);
  });
}

const kebab = (s) => s.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();

// Colores base y medidas (sin tema)
const cssBase = [];
for (const [group, scale] of Object.entries(tokens.color)) {
  for (const [step, val] of Object.entries(scale)) {
    if (typeof val === "string") cssBase.push(`  --sl-color-${group}-${step}: ${val};`);
    else for (const [k, v] of Object.entries(val)) cssBase.push(`  --sl-color-${group}-${step}-${k}: ${v};`);
  }
}
for (const [group, scale] of Object.entries({ space: tokens.space, radius: tokens.radius, motion: tokens.motion, shadow: tokens.shadow })) {
  for (const [k, v] of Object.entries(scale)) cssBase.push(`  --sl-${group}-${k}: ${v};`);
}
for (const [k, v] of Object.entries(tokens.font.size)) cssBase.push(`  --sl-font-size-${k}: ${v};`);
for (const [k, v] of Object.entries(tokens.font.weight)) cssBase.push(`  --sl-font-weight-${k}: ${v};`);
cssBase.push(`  --sl-font-family: ${tokens.font.family};`);

// Semántica por tema: light por defecto, dark con data-theme="dark"
const themeVars = (theme) =>
  Object.entries(tokens.semantic[theme]).map(([k, v]) => `  --sl-${kebab(k)}: ${resolve(v, tokens)};`);

const css = `/* GENERADO por packages/tokens/build.mjs. No editar a mano: editar tokens.json. */
:root {
${cssBase.join("\n")}
${themeVars("light").join("\n")}
  color-scheme: light;
}
[data-theme="dark"] {
${themeVars("dark").join("\n")}
  color-scheme: dark;
}
`;

// Objeto plano para React Native (sin px: números)
const flatSemantic = (theme) =>
  Object.fromEntries(Object.entries(tokens.semantic[theme]).map(([k, v]) => [k, resolve(v, tokens)]));
const numPx = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "string" && v.endsWith("px") ? parseFloat(v) : v]));
const js = `// GENERADO por packages/tokens/build.mjs. No editar a mano.
export const color = ${JSON.stringify(tokens.color, null, 2)};
export const space = ${JSON.stringify(numPx(tokens.space), null, 2)};
export const radius = ${JSON.stringify(numPx(tokens.radius), null, 2)};
export const fontSize = ${JSON.stringify(numPx(tokens.font.size), null, 2)};
export const fontWeight = ${JSON.stringify(tokens.font.weight, null, 2)};
export const theme = {
  light: ${JSON.stringify(flatSemantic("light"), null, 2)},
  dark: ${JSON.stringify(flatSemantic("dark"), null, 2)},
};
`;

mkdirSync(join(here, "dist"), { recursive: true });
writeFileSync(join(here, "dist", "tokens.css"), css);
writeFileSync(join(here, "dist", "tokens.js"), js);
console.log("tokens: dist/tokens.css y dist/tokens.js generados");
