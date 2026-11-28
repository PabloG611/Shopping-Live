import { Button, Chip, PriceTag, StockDots } from "../../../packages/ui-web/src";
import type { ProductoApi, VarianteApi } from "../api";

/** Producto en vista: lo que el comprador mira mientras la tienda presenta. */
export function FichaProducto({
  producto, varianteId, onElegirTalla, onApartar, apartando, puedeApartar, avisoLogin,
}: {
  producto: ProductoApi;
  varianteId: number | null;
  onElegirTalla: (v: VarianteApi) => void;
  onApartar: (v: VarianteApi) => void;
  apartando: boolean;
  puedeApartar: boolean;
  avisoLogin: boolean;
}) {
  const sel = producto.variantes.find((v) => v.id === varianteId) ?? null;
  const apartadas = sel ? Math.max(0, sel.stock_total - sel.vendidas - sel.disponibles) : 0;

  return (
    <article className="ficha">
      <div className="ficha__foto" aria-hidden="true">
        <span>{producto.nombre.charAt(0)}</span>
      </div>

      <div className="ficha__cuerpo">
        <p className="ficha__eyebrow">En vista ahora</p>
        <h2 className="ficha__nombre">{producto.nombre}</h2>
        <PriceTag price={Number(producto.precio)} compareAt={producto.precio_antes ? Number(producto.precio_antes) : undefined} />

        <p className="ficha__label">Talla</p>
        <div className="ficha__tallas">
          {producto.variantes.map((v) => (
            <Chip key={v.id} selected={v.id === varianteId} disabled={v.disponibles === 0} onClick={() => onElegirTalla(v)}>
              {v.talla}
              <span className="ficha__mini">{v.disponibles > 0 ? v.disponibles : "0"}</span>
            </Chip>
          ))}
        </div>

        {sel && (
          <div className="ficha__stock">
            <StockDots disponibles={sel.disponibles} reservadas={apartadas} vendidas={sel.vendidas} label={`Talla ${sel.talla}`} />
            <p className="ficha__stock-texto">
              {sel.disponibles === 0
                ? "Agotada en esta talla"
                : sel.disponibles <= 2
                  ? `Quedan ${sel.disponibles}. Se mueve rápido.`
                  : `${sel.disponibles} disponibles`}
            </p>
          </div>
        )}

        <Button
          size="lg"
          fullWidth
          disabled={!sel || sel.disponibles === 0 || !puedeApartar || apartando}
          loading={apartando}
          onClick={() => sel && onApartar(sel)}
        >
          {!sel ? "Elige una talla" : sel.disponibles === 0 ? "Agotada" : "Apartar esta talla"}
        </Button>
        {avisoLogin && <p className="ficha__nota">Entra con tu cuenta para apartar.</p>}
        {sel && sel.disponibles > 0 && <p className="ficha__nota">Tienes 2 minutos para pagar. Si no pagas, la unidad vuelve a la sala.</p>}
      </div>
    </article>
  );
}
