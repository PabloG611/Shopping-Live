import { ReservaTimer } from "../../../packages/ui-web/src";
import type { ReservaApi } from "../api";

export function Apartados({ reservas, onExpira }: { reservas: ReservaApi[]; onExpira: () => void }) {
  if (reservas.length === 0) {
    return <p className="apartados__vacio">Lo que apartes aparecerá aquí, con su reloj.</p>;
  }
  return (
    <ul className="apartados">
      {reservas.map((r) => (
        <li key={r.reserva_id} className="apartados__item">
          <div>
            <strong>{r.producto}</strong>
            <span className="apartados__talla">Talla {r.talla}</span>
          </div>
          <ReservaTimer expiraEn={new Date(r.expira_en).getTime()} onExpira={onExpira} />
        </li>
      ))}
    </ul>
  );
}
