import { useCallback, useEffect, useState } from "react";
import {
  api, ApiError, type EstadoLive, type LiveActivo, type LiveEvento, type ProductoApi, type ReservaApi, type VarianteApi,
} from "../api";
import { useSesion } from "../sesion";
import { Escenario } from "../live/Escenario";
import { FichaProducto } from "../live/FichaProducto";
import { Apartados } from "../live/Apartados";
import { useLiveSocket, type EstadoConexion } from "../live/useLiveSocket";

/**
 * Sala en vivo. Sigue a la transmisión: el producto que el vendedor presenta es el que se ve,
 * y las unidades se actualizan en tiempo real (WebSocket) con el REST como respaldo.
 * Solo se puede apartar mientras la tienda está en vivo.
 */
const RESPALDO_MS = 15_000;

function etiquetaConexion(e: EstadoConexion): string {
  if (e === "en_vivo") return "Tiempo real activo";
  if (e === "reconectando") return "Reconectando…";
  if (e === "sin_canal") return "Sin conexión en directo";
  return "Conectando…";
}

export function Sala() {
  const { usuario, token, cerrar } = useSesion();
  const [lives, setLives] = useState<LiveActivo[] | null>(null);
  const [slug, setSlug] = useState<string | null>(null);
  const [estado, setEstado] = useState<EstadoLive | null>(null);
  const [productos, setProductos] = useState<ProductoApi[]>([]);
  const [reservas, setReservas] = useState<ReservaApi[]>([]);
  const [indice, setIndice] = useState(0);
  const [varianteId, setVarianteId] = useState<number | null>(null);
  const [eventos, setEventos] = useState<string[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const [apartando, setApartando] = useState(false);

  const cargarLives = useCallback(async () => {
    try {
      const r = await api.livesActivos();
      setLives(r.data);
      // Si el live de la tienda que miras termina, NO te sacamos de ella: sigues viendo el
      // producto con el aviso "no está transmitiendo". Solo elegimos una si no hay ninguna.
      setSlug((actual) => actual ?? r.data[0]?.tienda.slug ?? null);
    } catch {
      setAviso("Se perdió la conexión con el servidor.");
    }
  }, []);

  const cargar = useCallback(async () => {
    if (!slug) return;
    try {
      const [p, e] = await Promise.all([api.productos(slug), api.estadoLive(slug)]);
      setProductos(p.data);
      setEstado(e.data);
      if (token) setReservas((await api.misReservas(token)).data);
    } catch {
      setAviso("Se perdió la conexión con la transmisión. Reintentando…");
    }
  }, [slug, token]);

  // Lista de transmisiones activas, con respaldo periódico.
  useEffect(() => {
    cargarLives();
    const id = setInterval(cargarLives, RESPALDO_MS);
    return () => clearInterval(id);
  }, [cargarLives]);

  // Datos de la transmisión elegida, con respaldo periódico.
  useEffect(() => {
    cargar();
    const id = setInterval(cargar, RESPALDO_MS);
    return () => clearInterval(id);
  }, [cargar]);

  // Tiempo real: el vendedor cambió el producto, o alguien apartó / compró.
  const conexion = useLiveSocket(slug, (evento: LiveEvento) => {
    if (evento.tipo === "live") {
      cargarLives();
    }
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
  const tiendaNombre = lives?.find((l) => l.tienda.slug === slug)?.tienda.nombre ?? "";

  return (
    <div className="sala">
      <header className="sala__barra">
        <div className="sala__marca">Shopping Live</div>
        <div className="sala__usuario">
          <span className="sala__conexion">{etiquetaConexion(conexion)}</span>
          <span>{usuario?.username}</span>
        </div>
      </header>

      {lives !== null && lives.length === 0 && (
        <p className="sala__vacio">No hay transmisiones en vivo en este momento.</p>
      )}

      {slug && (
        <main className="sala__cuerpo">
          <section className="sala__escena">
            <Escenario
              tienda={tiendaNombre}
              eventos={eventos}
              producto={producto}
              disponibles={varianteActual?.disponibles ?? 0}
              apartadas={varianteActual ? Math.max(0, varianteActual.stock_total - varianteActual.vendidas - varianteActual.disponibles) : 0}
              vendidas={varianteActual?.vendidas ?? 0}
            />

            {lives && lives.length > 1 && (
              <nav className="sala__carril" aria-label="Transmisiones en vivo">
                {lives.map((l) => (
                  <button
                    key={l.tienda.slug}
                    type="button"
                    className={`sala__mini ${l.tienda.slug === slug ? "sala__mini--on" : ""}`}
                    onClick={() => setSlug(l.tienda.slug)}
                    aria-pressed={l.tienda.slug === slug}
                  >
                    {l.tienda.nombre}
                  </button>
                ))}
              </nav>
            )}

            {productos.length > 1 && (
              <nav className="sala__carril" aria-label="Productos de la transmisión">
                {productos.map((p, i) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`sala__mini ${i === indice ? "sala__mini--on" : ""}`}
                    onClick={() => setIndice(i)}
                    aria-pressed={i === indice}
                  >
                    {p.nombre}
                    {p.id === estado?.producto_en_vista ? " · en vivo" : ""}
                  </button>
                ))}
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
      )}
    </div>
  );
}
