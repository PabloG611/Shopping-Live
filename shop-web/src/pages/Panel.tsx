import { useEffect, useState } from "react";
import { Badge, Button } from "../../../packages/ui-web/src";
import { api, ApiError, type TiendaApi } from "../api";
import { useSesion } from "../sesion";

const TONO = { borrador: "warning", activa: "success", suspendida: "danger" } as const;

/** Panel de vendedor y admin. Vendedor: su tienda. Admin: aprueba tiendas (R3.1). */
export function Panel() {
  const { usuario, token, cerrar } = useSesion();
  const [tiendas, setTiendas] = useState<TiendaApi[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);

  const cargar = () => {
    if (token) {
      api.tiendas(token).then((r) => setTiendas(r.results)).catch(() => setAviso("No se pudieron cargar las tiendas"));
    }
  };
  useEffect(cargar, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!usuario || !token) return null;
  const esAdmin = usuario.rol_principal === "admin";
  const miTienda = tiendas.find((t) => t.slug === usuario.tienda?.slug);

  async function aprobar(slug: string) {
    try {
      await api.aprobar(slug, token!);
      setAviso("Tienda aprobada");
      cargar();
    } catch (e) {
      setAviso(e instanceof ApiError ? e.message : "No se pudo aprobar");
    }
  }

  return (
    <main className="panel">
      <header className="panel__cabecera">
        <div>
          <h1>{esAdmin ? "Administración" : "Mi tienda"}</h1>
          <div className="panel__roles">
            {usuario.roles.map((r) => (
              <Badge key={r}>{r}</Badge>
            ))}
          </div>
        </div>
        <Button variant="secondary" onClick={cerrar}>Salir</Button>
      </header>

      {aviso && <p className="panel__texto">{aviso}</p>}

      {!esAdmin && (
        <section className="panel__tarjeta">
          {miTienda ? (
            <>
              <h2>{miTienda.nombre}</h2>
              <div><Badge tone={TONO[miTienda.estado]}>{miTienda.estado}</Badge></div>
              <p className="panel__texto">
                {miTienda.estado === "borrador"
                  ? "Tu tienda está en revisión. Cuando la plataforma la apruebe, aparecerá a los compradores."
                  : "Tu tienda está activa. Puedes publicar productos y preparar tu transmisión."}
              </p>
            </>
          ) : (
            <p className="panel__texto">Aún no tienes tienda.</p>
          )}
        </section>
      )}

      {esAdmin && (
        <div className="panel__lista">
          {tiendas.map((t) => (
            <div key={t.id}>
              <strong>{t.nombre}</strong>
              <div><Badge tone={TONO[t.estado]}>{t.estado}</Badge></div>
              {t.estado === "borrador" && <Button fullWidth onClick={() => aprobar(t.slug)}>Aprobar tienda</Button>}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
