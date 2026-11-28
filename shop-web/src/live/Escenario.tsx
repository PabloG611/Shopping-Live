import { LiveBadge, StockDots } from "../../../packages/ui-web/src";
import type { ProductoApi } from "../api";

/**
 * Escenario de la transmisión. El video en sí lo servirá un proveedor externo
 * (Mux / Cloudflare Stream / LiveKit, aún por decidir): aquí va la superficie
 * visual ya preparada. Mientras no haya proveedor, se muestra como "en preparación".
 * El producto en vista se "fija" sobre el video, como una etiqueta de producto.
 */
export function Escenario({
  tienda,
  eventos,
  producto,
  disponibles,
  apartadas,
  vendidas,
}: {
  tienda: string;
  eventos: string[];
  producto: ProductoApi | null;
  disponibles: number;
  apartadas: number;
  vendidas: number;
}) {
  return (
    <div className="escenario">
      <div className="escenario__fondo" aria-hidden="true" />
      <div className="escenario__top">
        <LiveBadge />
        <span className="escenario__host">{tienda}</span>
      </div>

      <div className="escenario__centro">
        <p className="escenario__sinsenal">Transmisión en preparación</p>
        <p className="escenario__nota">El video llega con el proveedor de streaming.</p>
      </div>

      {producto && (
        <div className="escenario__pin">
          <span className="escenario__pin-nombre">{producto.nombre}</span>
          <span className="escenario__pin-precio">
            {new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(Number(producto.precio))}
          </span>
          <StockDots disponibles={disponibles} reservadas={apartadas} vendidas={vendidas} label={producto.nombre} />
        </div>
      )}

      <ul className="escenario__feed" aria-live="polite">
        {eventos.map((e, i) => (
          <li key={i} style={{ opacity: Math.max(0.35, 1 - i * 0.22) }}>{e}</li>
        ))}
      </ul>
    </div>
  );
}
