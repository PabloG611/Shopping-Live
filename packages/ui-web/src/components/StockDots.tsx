/**
 * Stock como unidades visibles (R2.5). Cada punto es una prenda:
 * - disponible  → punto lleno
 * - reservada   → punto con anillo (alguien la tiene apartada, aún no pagada)
 * - vendida     → punto apagado
 * El conteo se lee de un vistazo; no depende solo de un número.
 */
export interface StockDotsProps {
  disponibles: number;
  reservadas: number;
  vendidas: number;
  /** Etiqueta accesible para lectores de pantalla. */
  label?: string;
}

export function StockDots({ disponibles, reservadas, vendidas, label }: StockDotsProps) {
  const dots = [
    ...Array.from({ length: disponibles }, () => "disponible" as const),
    ...Array.from({ length: reservadas }, () => "reservada" as const),
    ...Array.from({ length: vendidas }, () => "vendida" as const),
  ];
  const resumen = `${disponibles} disponibles, ${reservadas} apartadas, ${vendidas} vendidas`;
  return (
    <div className="sl-dots" role="img" aria-label={label ? `${label}: ${resumen}` : resumen}>
      {dots.map((estado, i) => (
        <span key={i} className={`sl-dots__dot sl-dots__dot--${estado}`} />
      ))}
    </div>
  );
}
