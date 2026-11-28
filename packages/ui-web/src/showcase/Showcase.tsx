import { useState } from "react";
import {
  Badge, Button, Card, Input, LiveBadge, PriceTag, StockCounter,
} from "../index";

// Vitrina: cada componente se ve en todas sus variantes. Cuando se agrega uno nuevo,
// va aquí también. Así el equipo ve el estado real del diseño sin correr la app entera.

const SWATCHES: { name: string; token: string }[] = [
  { name: "brand-500 (live)", token: "--sl-color-brand-500" },
  { name: "brand-600 (primario)", token: "--sl-color-brand-600" },
  { name: "accent-500 (oferta)", token: "--sl-color-accent-500" },
  { name: "ink-900 (texto)", token: "--sl-color-ink-900" },
  { name: "ink-500 (subtle)", token: "--sl-color-ink-500" },
  { name: "success", token: "--sl-color-status-success" },
  { name: "warning", token: "--sl-color-status-warning" },
  { name: "danger", token: "--sl-color-status-danger" },
  { name: "info", token: "--sl-color-status-info" },
];

function ProductCardDemo() {
  // Ejemplo de composición: una tarjeta de producto hecha SOLO con componentes de la librería.
  return (
    <Card padding="sm" className="vit__product">
      <img src="https://placehold.co/400x320/png?text=Camiseta" alt="" />
      <div style={{ display: "flex", justifyContent: "space-between", margin: "var(--sl-space-3) 0" }}>
        <strong>Camiseta roja</strong>
        <Badge tone="offer">-20%</Badge>
      </div>
      <PriceTag price={64000} compareAt={80000} />
      <div style={{ margin: "var(--sl-space-2) 0 var(--sl-space-3)" }}>
        <StockCounter available={2} />
      </div>
      <Button fullWidth>Apartar · talla M</Button>
    </Card>
  );
}

export function Showcase() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [loading, setLoading] = useState(false);

  return (
    <div className="vit" data-theme={theme}>
      <div className="vit__top">
        <div>
          <h1>Shopping Live · Componentes</h1>
          <p className="vit__muted">Vitrina viva de la librería. Si algo se ve mal aquí, se ve mal en todas las apps.</p>
        </div>
        <Button variant="secondary" onClick={() => setTheme(theme === "light" ? "dark" : "light")}>
          Tema: {theme === "light" ? "claro" : "oscuro"}
        </Button>
      </div>

      <h2>Paleta (tokens)</h2>
      <div className="vit__swatches">
        {SWATCHES.map((s) => (
          <div key={s.token} className="vit__swatch">
            <div style={{ background: `var(${s.token})` }} />
            <div>{s.name}</div>
          </div>
        ))}
      </div>

      <h2>Botones</h2>
      <div className="vit__row">
        <Button>Primario</Button>
        <Button variant="secondary">Secundario</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger">Eliminar</Button>
        <Button disabled>Deshabilitado</Button>
        <Button size="sm">Pequeño</Button>
        <Button size="lg">Grande</Button>
        <Button loading={loading} onClick={() => { setLoading(true); setTimeout(() => setLoading(false), 1200); }}>
          Probar carga
        </Button>
      </div>

      <h2>Etiquetas y estado en vivo</h2>
      <div className="vit__row">
        <LiveBadge />
        <Badge>Neutral</Badge>
        <Badge tone="success">Confirmado</Badge>
        <Badge tone="warning">Pendiente</Badge>
        <Badge tone="danger">Fallido</Badge>
        <Badge tone="info">Info</Badge>
        <Badge tone="offer">Oferta</Badge>
      </div>

      <h2>Stock (R2.5: baja al instante)</h2>
      <div className="vit__row">
        <StockCounter available={25} />
        <StockCounter available={3} />
        <StockCounter available={0} />
      </div>

      <h2>Precio (envío incluido, R6.2)</h2>
      <div className="vit__row">
        <PriceTag price={45000} />
        <PriceTag price={64000} compareAt={80000} />
      </div>

      <h2>Formularios</h2>
      <Card style={{ maxWidth: 420 }}>
        <div style={{ display: "grid", gap: "var(--sl-space-4)" }}>
          <Input label="Nombre de la tienda" placeholder="Ej. Moda Bogotá" hint="Así te verán los compradores" />
          <Input label="Correo" defaultValue="correo-malo" error="Revisa el formato del correo" />
        </div>
      </Card>

      <h2>Tarjetas</h2>
      <div className="vit__grid">
        <ProductCardDemo />
        <ProductCardDemo />
        <Card>
          <strong>Tarjeta simple</strong>
          <p className="vit__muted">Contenedor genérico con sombra y borde de token.</p>
        </Card>
      </div>
    </div>
  );
}
