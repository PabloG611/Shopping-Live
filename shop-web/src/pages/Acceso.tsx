import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Badge, Button } from "../../../packages/ui-web/src";
import { api, ApiError } from "../api";
import { useSesion } from "../sesion";
import { inicioPara } from "../App";

// Atajos SOLO en desarrollo: cuentas de `manage.py seed_demo` (bk-shop).
const DEMO = [
  { etiqueta: "Comprador", username: "comprador", password: "Compra#Demo2026" },
  { etiqueta: "Vendedor", username: "vendedor2", password: "Vende2#Demo2026" },
  { etiqueta: "Admin", username: "admin", password: "Admin#Demo2026" },
] as const;

// Enlaces de la marca (se completan con las cuentas reales de Shopping Live).
const REDES = [
  { nombre: "Instagram", href: "#" },
  { nombre: "TikTok", href: "#" },
  { nombre: "YouTube", href: "#" },
  { nombre: "WhatsApp", href: "#" },
];

function IconoRed({ nombre }: { nombre: string }) {
  // Iconos simples y propios (trazos), sin logos de terceros.
  const trazo = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const };
  switch (nombre) {
    case "Instagram":
      return (
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="5" {...trazo} />
          <circle cx="12" cy="12" r="4" {...trazo} />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" />
        </svg>
      );
    case "TikTok":
      return (
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" {...trazo} />
          <path d="M14 3c.5 3 2.5 4.5 5 4.5" {...trazo} />
        </svg>
      );
    case "YouTube":
      return (
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <rect x="2.5" y="6" width="19" height="12" rx="4" {...trazo} />
          <path d="M10 9.5v5l4.5-2.5z" fill="currentColor" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path d="M4 5h16v10H9l-4 4v-4H4z" {...trazo} />
        </svg>
      );
  }
}

export function Acceso() {
  const { iniciar } = useSesion();
  const navegar = useNavigate();
  const [modo, setModo] = useState<"login" | "registro">("login");
  const [form, setForm] = useState({ username: "", password: "", confirmar: "", email: "", rol: "comprador", nombre_tienda: "" });
  const [mostrarClave, setMostrarClave] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  async function entrar(username: string, password: string) {
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      const r = await api.login(username, password);
      iniciar(r.data.usuario, r.data.access);
      navegar(inicioPara(r.data.usuario.rol_principal), { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No hay conexión con el servidor");
    } finally {
      setBusy(false);
    }
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (modo === "login") return entrar(form.username, form.password);
    if (form.password !== form.confirmar) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.registro({
        username: form.username, email: form.email, password: form.password,
        rol: form.rol, nombre_tienda: form.nombre_tienda,
      });
      setOk("Cuenta creada. Ya puedes entrar.");
      setModo("login");
      setForm({ ...form, password: "", confirmar: "" });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo crear la cuenta");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <nav className="auth__redes" aria-label="Redes de Shopping Live">
        {REDES.map((r) => (
          <a key={r.nombre} href={r.href} aria-label={r.nombre} className="auth__red">
            <IconoRed nombre={r.nombre} />
          </a>
        ))}
      </nav>

      <header className="auth__titulo">
        <p className="auth__marca">Shopping Live</p>
        <h1>{modo === "login" ? "Bienvenido" : "Crea tu cuenta"}</h1>
      </header>

      <section className="auth__tarjeta" aria-labelledby="auth-titulo">
        <div className="auth__halo" aria-hidden="true" />
        <div className="auth__cuerpo">
          <h2 id="auth-titulo">{modo === "login" ? "Iniciar sesión" : "Registro"}</h2>

          <form onSubmit={enviar} className="auth__form">
            {modo === "login" ? (
              <label className="auth__campo">
                <span>Usuario</span>
                <input autoComplete="username" value={form.username} onChange={set("username")} required />
              </label>
            ) : (
              <label className="auth__campo">
                <span>Correo</span>
                <input type="email" autoComplete="email" value={form.email} onChange={set("email")} required />
              </label>
            )}

            <label className="auth__campo">
              <span>Contraseña</span>
              <span className="auth__clave">
                <input
                  type={mostrarClave ? "text" : "password"}
                  autoComplete={modo === "login" ? "current-password" : "new-password"}
                  value={form.password}
                  onChange={set("password")}
                  required
                />
                <button type="button" className="auth__ojo" onClick={() => setMostrarClave(!mostrarClave)}
                  aria-label={mostrarClave ? "Ocultar contraseña" : "Mostrar contraseña"}>
                  {mostrarClave ? "Ocultar" : "Ver"}
                </button>
              </span>
            </label>

            {modo === "registro" && (
              <>
                <label className="auth__campo">
                  <span>Confirmar contraseña</span>
                  <input type={mostrarClave ? "text" : "password"} autoComplete="new-password"
                    value={form.confirmar} onChange={set("confirmar")} required />
                </label>
                <label className="auth__campo">
                  <span>Quiero</span>
                  <select value={form.rol} onChange={set("rol")}>
                    <option value="comprador">Comprar en vivo</option>
                    <option value="vendedor">Vender (crear mi tienda)</option>
                  </select>
                </label>
                {form.rol === "vendedor" && (
                  <label className="auth__campo">
                    <span>Nombre de tu tienda</span>
                    <input value={form.nombre_tienda} onChange={set("nombre_tienda")} required />
                  </label>
                )}
                {form.rol === "comprador" && (
                  <label className="auth__campo">
                    <span>Usuario</span>
                    <input autoComplete="username" value={form.username} onChange={set("username")} required />
                  </label>
                )}
              </>
            )}

            {error && <Badge tone="danger">{error}</Badge>}
            {ok && <Badge tone="success">{ok}</Badge>}

            <button type="submit" className="auth__enviar" disabled={busy}>
              {busy ? "Un momento…" : modo === "login" ? "Entrar" : "Crear cuenta"}
            </button>
          </form>

          <button type="button" className="auth__alternar"
            onClick={() => { setModo(modo === "login" ? "registro" : "login"); setError(null); setOk(null); }}>
            {modo === "login" ? "¿No tienes cuenta? Regístrate" : "Ya tengo cuenta"}
          </button>

          {import.meta.env.DEV && modo === "login" && (
            <div className="auth__demo">
              <span>Demo local</span>
              <div>
                {DEMO.map((d) => (
                  <Button key={d.username} variant="secondary" size="sm" disabled={busy}
                    onClick={() => entrar(d.username, d.password)}>
                    {d.etiqueta}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
