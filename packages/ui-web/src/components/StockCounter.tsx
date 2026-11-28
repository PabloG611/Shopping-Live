export interface StockCounterProps {
  available: number;
  /** Por debajo de este número se muestra como "pocas unidades" (urgencia). */
  lowThreshold?: number;
}

/** Stock disponible en vivo (R2.5). Cuando llega a 0 no se oculta: se muestra agotado. */
export function StockCounter({ available, lowThreshold = 3 }: StockCounterProps) {
  if (available <= 0) return <span className="sl-stock sl-stock--out">Agotado</span>;
  if (available <= lowThreshold) return <span className="sl-stock sl-stock--low">Quedan {available}</span>;
  return <span className="sl-stock sl-stock--ok">Disponibles: {available}</span>;
}
