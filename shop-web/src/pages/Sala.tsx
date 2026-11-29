import { useCallback, useEffect, useState } from "react";
import { Button, LiveBadge } from "../../../packages/ui-web/src";
import {
  api, ApiError, type EstadoLive, type LiveActivo, type LiveEvento, type ProductoApi, type ReservaApi, type VarianteApi,
} from "../api";
import { useSesion } from "../sesion";
import { Escenario } from "../live/Escenario";
import { FichaProducto } from "../live/FichaProducto";
import { Apartados } from "../live/Apartados";
import { useLiveSocket, type EstadoConexion } from "../live/useLiveSocket";

/**
 * Sala de transmisiones en dos etapas:
 * 1. Feed vertical: se desliza entre los lives en vivo y eliges cuál entrar.
 * 2. Dentro del live: video, todos los productos del live, la ficha de la talla, tus apartados
 *    y el movimiento en directo (tiempo real por WebSocket, con el REST como respaldo).
 * Solo se puede apartar mientras la tienda está en vivo.
 */
const RESPALDO_MS = 10_000;
const PRECIO = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

interface Elegido {
  slug: string;
  nombre: string;
}

function etiquetaConexion(e: EstadoConexion): string {
  if (e === "en_vivo") return "Tiempo real activo";
  if (e === "reconectando") return "Reconectando…";
  if (e === "sin_canal") return "Sin conexión en directo";
  return "Conectando…";
}

export function Sala() {
  const { usuario } = useSesion();
  const [lives, setLives] = useState<LiveActivo[] | null>(null);
  const [elegido, setElegido] = useState<Elegido | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const cargarLives = useCallback(async () => {
    try {
      const r = await api.livesActivos();
      setLives(r.data);
      setAviso(null);
    } catch {
      setAviso("Se perdió la conexión con el servidor.");
    }
  }, []);

  useEffect(() => {
    cargarLives();
    const id = setInterval(cargarLives, RESPALDO_MS);
    return () => clearInterval(id);
  }, [cargarLives]);

  return (
    <div className="sala">
      <header className="sala__barra">
        <div className="sala__marca">Shopping Live</div>
        <div className="sala__usuario">
          {elegido && <span className="sala__conexion">{elegido.nombre}</span>}
          <span>{usuario?.username}</span>
        </div>
      </header>

      {aviso && <p className="sala__aviso">{aviso}</p>}

      {elegido ? (
        <SalaEnVivo
          key={elegido.slug}
          slug={elegido.slug}
          nombre={elegido.nombre}
          siguientes={lives ?? []}
          onSalir={() => setElegido(null)}
          onCambiar={setElegido}
        />
      ) : (
        <Feed lives={lives} onElegir={setElegido} />
      )}
    </div>
  );
}

/** Etapa 1: lives en vivo, uno por pantalla, desplazables. */
function Feed({ lives, onElegir }: { lives: LiveActivo[] | null; onElegir: (e: Elegido) => void }) {
  if (lives === null) return <p className="feed__vacio">Cargando transmisiones…</p>;
  if (lives.length === 0) return <p className="feed__vacio">No hay transmisiones en vivo en este momento.</p>;
  return (
    <section className="feed" aria-label="Transmisiones en vivo">
      {lives.map((l) => (
        <article key={l.tienda.slug} className="feed__tarjeta">
          <div className="feed__fondo" aria-hidden="true">
            <span>{l.tienda.nombre.charAt(0)}</span>
          </div>
          <div className="feed__info">
            <LiveBadge />
            <h2>{l.tienda.nombre}</h2>
            {l.vista ? (
              <p className="feed__vista">
                En vista: <strong>{l.vista.nombre}</strong> · {PRECIO.format(Number(l.vista.precio))}
              </p>
            ) : (
              <p className="feed__vista">Aún no presentan producto</p>
            )}
            <p className="feed__meta">{l.total_productos} productos en este live</p>
            <Button size="lg" onClick={() => onElegir({ slug: l.tienda.slug, nombre: l.tienda.nombre })}>
              Entrar al live
            </Button>
          </div>
        </article>
      ))}
    </section>
  );
}

/** Etapa 2: dentro del live, con todos sus recursos. */
function SalaEnVivo({
  slug, nombre, siguientes, onSalir, onCambiar,
}: {
  slug: string;
  nombre: string;
  siguientes: LiveActivo[];
  onSalir: () => void;
  onCambiar: (e: Elegido) => void;
}) {
  const { token, cerrar } = useSesion();
  const [estado, setEstado] = useState<EstadoLive | null>(null);
  const [productos, setProductos] = useState<ProductoApi[]>([]);
  const [reservas, setReservas] = useState<ReservaApi[]>([]);
  const [indice, setIndice] = useState(0);
  const [varianteId, setVarianteId] = useState<number | null>(null);
  const [eventos, setEventos] = useState<string[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const [apartando, setApartando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const [p, e] = await Promise.all([api.productos(slug), api.estadoLive(slug)]);
      setProductos(p.data);
      setEstado(e.data);
      if (token) setReservas((await api.misReservas(token)).data);
    } catch {
      setAviso("Se perdió la conexión con la transmisión. Reintentando…");
    }
  }, [slug, token]);

  useEffect(() => {
    cargar();
    const id = setInterval(cargar, RESPALDO_MS);
    return () => clearInterval(id);
  }, [cargar]);

  // Tiempo real: el vendedor cambió el producto, o alguien apartó / compró.
  const conexion = useLiveSocket(slug, (evento: LiveEvento) => {
    cargar();
    if (evento.tipo === "stock") {
      setEventos((prev) => [
        evento.evento === "vendida" ? "Una talla se vendió" : "Alguien apartó una talla",
        ...prev,
      ].slice(0, 4));
    }
  });

  // Seguir al producto que el vendedor presenta.
  useEffect(() => {
    if (!estado?.producto_en_vista) return;
    const i = productos.findIndex((p) => p.id === estado.producto_en_vista);
    if (i >= 0) setIndice(i);
  }, [estado?.producto_en_vista, productos]);

  const producto = productos[indice] ?? null;
  const varianteActual: VarianteApi | null = producto?.variantes.find((v) => v.id === varianteId) ?? null;

  // Al cambiar de producto, elegir la primera talla con unidades.
  useEffect(() => {
    if (!producto) return;
    const primera = producto.variantes.find((v) => v.disponibles > 0) ?? producto.variantes[0];
    setVarianteId(primera ? primera.id : null);
  }, [producto?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function apartar(v: VarianteApi) {
    if (!token || !producto) return;
    setApartando(true);
    setAviso(null);
    try {
      await api.apartar(v.id, token);
      setAviso(`Listo: ${producto.nombre} (${v.talla}) apartada. Paga antes de que se acabe el reloj.`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        cerrar();
        return;
      }
      setAviso(e instanceof ApiError ? e.message : "No se pudo apartar");
    } finally {
      setApartando(false);
      await cargar();
    }
  }

  const conSesion = Boolean(token);
  const enVivo = Boolean(estado?.activo);

  // Siguiente live de la lista (para deslizar al siguiente sin volver al feed).
  const i = siguientes.findIndex((l) => l.tienda.slug === slug);
  const sig = siguientes.length > 1 ? siguientes[(i + 1 + siguientes.length) % siguientes.length] : null;

  return (
    <main className="sala__cuerpo">
      <section className="sala__escena">
        <div className="sala__acciones">
          <button type="button" className="sala__volver" onClick={onSalir}>← Transmisiones</button>
          {sig && sig.tienda.slug !== slug && (
            <button
              type="button"
              className="sala__siguiente"
              onClick={() => onCambiar({ slug: sig.tienda.slug, nombre: sig.tienda.nombre })}
            >
              Siguiente live ↓
            </button>
          )}
          <span className={`sala__conexion ${conexion === "en_vivo" ? "" : "sala__conexion--off"}`}>
            {etiquetaConexion(conexion)}
          </span>
        </div>

        <Escenario
          tienda={nombre}
          eventos={eventos}
          producto={producto}
          disponibles={varianteActual?.disponibles ?? 0}
          apartadas={varianteActual ? Math.max(0, varianteActual.stock_total - varianteActual.vendidas - varianteActual.disponibles) : 0}
          vendidas={varianteActual?.vendidas ?? 0}
          slug={slug}
          enVivo={enVivo}
        />

        {productos.length > 0 && (
          <nav className="rail" aria-label="Productos de la transmisión">
            {productos.map((p, n) => {
              const disponibles = p.variantes.reduce((s, v) => s + v.disponibles, 0);
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`rail__producto ${n === indice ? "rail__producto--on" : ""}`}
                  onClick={() => setIndice(n)}
                  aria-pressed={n === indice}
                >
                  <span className="rail__inicial" aria-hidden="true">{p.nombre.charAt(0)}</span>
                  <span className="rail__texto">
                    <strong>{p.nombre}</strong>
                    <small>{PRECIO.format(Number(p.precio))} · {disponibles} disp.</small>
                  </span>
                  {p.id === estado?.producto_en_vista && <span className="rail__vivo">En pantalla</span>}
                </button>
              );
            })}
          </nav>
        )}
      </section>

      <aside className="sala__lateral">
        {!enVivo && <p className="sala__aviso">La tienda no está transmitiendo. Puedes ver el catálogo, pero no apartar.</p>}
        {producto && (
          <FichaProducto
            producto={producto}
            varianteId={varianteId}
            onElegirTalla={(v) => setVarianteId(v.id)}
            onApartar={apartar}
            apartando={apartando}
            puedeApartar={conSesion && enVivo}
            avisoLogin={!conSesion}
          />
        )}
        {aviso && <p className="sala__aviso">{aviso}</p>}
        <section className="sala__apartados">
          <h3>Tus apartados</h3>
          <Apartados reservas={reservas} onExpira={cargar} />
        </section>
      </aside>
    </main>
  );
}
