/** Indicador de live activo. Color reservado a "en vivo" (token --sl-live). */
export function LiveBadge({ label = "EN VIVO" }: { label?: string }) {
  return (
    <span className="sl-live" role="status">
      <span className="sl-live__dot" aria-hidden="true" />
      {label}
    </span>
  );
}
