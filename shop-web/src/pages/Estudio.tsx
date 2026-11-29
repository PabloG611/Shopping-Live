import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Badge, Button, Input } from "../../../packages/ui-web/src";
import { api, ApiError, type EstadoLive, type LiveEvento, type ProductoApi, type TiendaApi } from "../api";
import { useSesion } from "../sesion";
import { Link } from "react-router-dom";
import { useLiveSocket } from "../live/useLiveSocket";

/**
 * Estudio del vendedor: inicia el live, presenta productos y ve el movimiento en directo.
 * El movimiento NO muestra nombres de compradores: solo cuántas unidades cambiaron.
 */
const RESPALDO_MS = 15_000;

const TONO = { borrador: "warning", activa: "success", suspendida: "danger" } as const;

export function Estudio() {
  const { usuario, token, cerrar } = useSesion();
  const [tienda, setTienda] = useState<TiendaApi | null>(null);
  const [estado, setEstado] = useState<EstadoLive | null>(null);
  const [productos, setProductos] = useState<ProductoApi[]>([]);
  const [movimiento, setMovimiento] = useState<string[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [form, setForm] = useState({ nombre: "", precio: "", talla: "", stock: "" });

  const slug = usuario?.tienda?.slug ?? null;

  const cargar = useCallback(async () => {
    if (!token || !slug) return;
    try {
      const [t, e, p] = await Promise.all([api.tiendas(token), api.estadoLive(slug), api.productos(slug)]);
      setTienda(t.results.find((x) => x.slug === slug) ?? null);
      setEstado(e.data);
      setProductos(p.data);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) cerrar();
      else setAviso("No se pudo cargar tu estudio.");
    }
  }, [token, slug, cerrar]);

  useEffect(() => {
    cargar();
    const id = setInterval(cargar, RESPALDO_MS);
    return () => clearInterval(id);
  }, [cargar]);

  const conexion = useLiveSocket(slug, (evento: LiveEvento) => {
    cargar();
    if (evento.tipo === "stock") {
      const t = productos.flatMap((p) => p.variantes).find((v) => v.id === evento.variante_id);
      const etiqueta = t ? `Talla ${t.talla}` : "Una talla";
      setMovimiento((prev) => [
        `${etiqueta}: ${evento.evento === "vendida" ? "vendida" : "apartada"}`,
        ...prev,
      ].slice(0, 12));
    }
  });

  async function accion(fn: () => Promise<unknown>, ok: string) {
    setOcupado(true);
    setAviso(null);
    try {
      await fn();
      setAviso(ok);
      await cargar();
    } catch (e) {
      setAviso(e instanceof ApiError ? e.message : "No se pudo completar la acción");
    } finally {
      setOcupado(false);
    }
  }

  async function publicar(e: FormEvent) {
    e.preventDefault();
    if (!token || !slug) return;
    await accion(
      () => api.crearProducto(slug, token, {
        nombre: form.nombre,
        precio: form.precio,
        variantes: [{ talla: form.talla, stock_total: Number(form.stock) }],
      }),
      "Producto publicado",
    );
    setForm({ nombre: "", precio: "", talla: "", stock: "" });
  }

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  if (!usuario) return null;

  return (
    <main className="estudio">
      <header className="estudio__cabecera">
        <div>
          <p className="estudio__eyebrow">Estudio</p>
          <h1>{tienda?.nombre ?? usuario.tienda?.nombre ?? "Mi tienda"}</h1>
          <div className="estudio__estado">
            {tienda && <Badge tone={TONO[tienda.estado]}>{tienda.estado}</Badge>}
            <span className="estudio__conexion">{conexion === "en_vivo" ? "Tiempo real activo" : "Conectando…"}</span>
          </div>
        </div>
        <Button variant="secondary" onClick={cerrar}>Salir</Button>
      </header>

      {aviso && <p className="estudio__aviso">{aviso}</p>}

      {tienda?.estado !== "activa" && (
        <section className="estudio__bloque">
          <h2>Tu tienda está en revisión</h2>
          <p>Cuando la plataforma la apruebe podrás iniciar tu live y vender. Mientras tanto puedes publicar productos.</p>
        </section>
      )}

      {tienda?.estado === "activa" && (
        <section className="estudio__bloque estudio__live">
          <div>
            <h2>{estado?.activo ? "Estás en vivo" : "Fuera de transmisión"}</h2>
            <p>{estado?.activo
              ? "Los compradores pueden apartar mientras estés en vivo."
              : "Inicia el live para que los compradores puedan apartar."}</p>
          </div>
          {estado?.activo && <Link to="/transmitir" className="estudio__ir-transmitir">Ir a transmitir desde mi cámara →</Link>}
          {estado?.activo ? (
            <Button variant="danger" loading={ocupado} onClick={() => token && slug && accion(() => api.finalizarLive(slug, token), "Live finalizado")}>
              Terminar live
            </Button>
          ) : (
            <Button loading={ocupado} onClick={() => token && slug && accion(() => api.iniciarLive(slug, token), "¡Estás en vivo!")}>
              Iniciar live
            </Button>
          )}
        </section>
      )}

      <div className="estudio__grid">
        <section className="estudio__bloque">
          <h2>Productos</h2>
          {productos.length === 0 && <p className="estudio__vacio">Aún no has publicado productos.</p>}
          <ul className="estudio__lista">
            {productos.map((p) => {
              const enVista = estado?.producto_en_vista === p.id;
              return (
                <li key={p.id} className={enVista ? "estudio__item estudio__item--vista" : "estudio__item"}>
                  <div>
                    <strong>{p.nombre}</strong>
                    <div className="estudio__tallas">
                      {p.variantes.map((v) => (
                        <span key={v.id}>{v.talla}: {v.disponibles} disp. · {v.vendidas} vend.</span>
                      ))}
                    </div>
                  </div>
                  {estado?.activo && (
                    <Button size="sm" variant={enVista ? "secondary" : "primary"} disabled={enVista || ocupado}
                      onClick={() => token && slug && accion(() => api.presentar(slug, p.id, token), `Presentando ${p.nombre}`)}>
                      {enVista ? "En pantalla" : "Presentar"}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <section className="estudio__bloque">
          <h2>Publicar producto</h2>
          <form onSubmit={publicar} className="estudio__form">
            <Input label="Nombre" value={form.nombre} onChange={set("nombre")} required />
            <Input label="Precio (COP)" inputMode="numeric" value={form.precio} onChange={set("precio")} required />
            <Input label="Talla" value={form.talla} onChange={set("talla")} required hint="Por ejemplo M, 32 o única" />
            <Input label="Unidades" inputMode="numeric" value={form.stock} onChange={set("stock")} required />
            <Button type="submit" loading={ocupado} disabled={tienda?.estado === "suspendida"}>Publicar</Button>
          </form>
        </section>

        <section className="estudio__bloque">
          <h2>Movimiento en directo</h2>
          {movimiento.length === 0 && <p className="estudio__vacio">Aquí aparecerán las unidades que se aparten.</p>}
          <ul className="estudio__feed">
            {movimiento.map((m, i) => <li key={i}>{m}</li>)}
          </ul>
        </section>
      </div>
    </main>
  );
}
