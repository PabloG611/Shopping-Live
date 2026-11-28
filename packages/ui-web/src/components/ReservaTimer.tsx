import { useEffect, useState } from "react";

/**
 * Reloj de una reserva (R2.3 / R2.6). Cuando llega a cero, la reserva expira
 * y el stock vuelve. El componente solo muestra; la expiración la decide el backend.
 */
export interface ReservaTimerProps {
  /** Momento de expiración (ms desde epoch). */
  expiraEn: number;
  onExpira?: () => void;
}

function formato(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function ReservaTimer({ expiraEn, onExpira }: ReservaTimerProps) {
  const [restante, setRestante] = useState(() => expiraEn - Date.now());

  useEffect(() => {
    const id = setInterval(() => {
      const r = expiraEn - Date.now();
      setRestante(r);
      if (r <= 0) {
        clearInterval(id);
        onExpira?.();
      }
    }, 500);
    return () => clearInterval(id);
  }, [expiraEn, onExpira]);

  const urgente = restante <= 30_000;
  return (
    <span className={`sl-timer ${urgente ? "sl-timer--urgente" : ""}`} aria-live="off">
      {restante > 0 ? `Apartada · ${formato(restante)}` : "Expirada"}
    </span>
  );
}
