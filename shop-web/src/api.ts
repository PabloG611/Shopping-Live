// Cliente de la API de bk-shop. Formato: { status, message, data?, errors?, code? }.
export interface Usuario {
  id: number;
  username: string;
  email: string;
  roles: string[];
  rol_principal: "admin" | "vendedor" | "comprador";
  tienda: { slug: string; nombre: string; estado: string } | null;
}

export interface TiendaApi {
  id: string;
  nombre: string;
  slug: string;
  descripcion: string;
  estado: "borrador" | "activa" | "suspendida";
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`/api-shop${path}`, { ...init, headers });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body.message ?? "Error inesperado", body.code);
  return body as T;
}

export interface VarianteApi {
  id: number;
  talla: string;
  stock_total: number;
  vendidas: number;
  disponibles: number;
}

export interface ProductoApi {
  id: number;
  nombre: string;
  descripcion: string;
  precio: string;
  precio_antes: string | null;
  variantes: VarianteApi[];
}

export interface ReservaApi {
  reserva_id: number;
  producto: string;
  talla: string;
  expira_en: string;
}

export interface EstadoLive {
  activo: boolean;
  live_id?: number;
  producto_en_vista?: number | null;
  iniciado_en?: string;
}

export interface LiveActivo {
  tienda: { slug: string; nombre: string };
  producto_en_vista: number | null;
  vista: { nombre: string; precio: string } | null;
  total_productos: number;
  iniciado_en: string;
}

/** Evento de tiempo real. Sin datos personales: solo qué cambió. */
export type LiveEvento =
  | { tipo: "stock"; variante_id: number; evento: "apartada" | "vendida" }
  | ({ tipo: "live" } & EstadoLive);

export const api = {
  // Catálogo y stock
  productos: (slug: string) => request<{ data: ProductoApi[] }>(`/tiendas/${slug}/productos/`),
  crearProducto: (slug: string, token: string, body: unknown) =>
    request<{ data: ProductoApi }>(`/tiendas/${slug}/productos/`, { method: "POST", body: JSON.stringify(body) }, token),
  apartar: (varianteId: number, token: string) =>
    request<{ data: { reserva_id: number; expira_en: string } }>(
      `/variantes/${varianteId}/apartar/`, { method: "POST" }, token,
    ),
  misReservas: (token: string) => request<{ data: ReservaApi[] }>("/reservas/mias/", {}, token),

  // Live
  livesActivos: () => request<{ data: LiveActivo[] }>("/lives/activos/"),
  estadoLive: (slug: string) => request<{ data: EstadoLive }>(`/tiendas/${slug}/live/`),
  iniciarLive: (slug: string, token: string) =>
    request<{ data: EstadoLive }>(`/tiendas/${slug}/live/iniciar/`, { method: "POST" }, token),
  finalizarLive: (slug: string, token: string) =>
    request<{ data: EstadoLive }>(`/tiendas/${slug}/live/finalizar/`, { method: "POST" }, token),
  presentar: (slug: string, productoId: number, token: string) =>
    request<{ data: EstadoLive }>(
      `/tiendas/${slug}/live/presentar/`, { method: "POST", body: JSON.stringify({ producto_id: productoId }) }, token,
    ),

  claveTransmision: (slug: string, token: string) =>
    request<{ data: { clave: string } }>(`/tiendas/${slug}/live/clave/`, {}, token),

  // Cuenta y tiendas
  login: (username: string, password: string) =>
    request<{ data: { access: string; usuario: Usuario } }>("/auth/login/", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  registro: (payload: Record<string, string>) =>
    request("/auth/registro/", { method: "POST", body: JSON.stringify(payload) }),
  tiendas: (token?: string) => request<{ results: TiendaApi[] }>("/tiendas/", {}, token),
  aprobar: (slug: string, token: string) =>
    request(`/tiendas/${slug}/aprobar/`, { method: "POST" }, token),
};

/** URL del canal de tiempo real de una tienda (sigue el protocolo de la página). */
export function urlLiveSocket(slug: string): string {
  const proto = window.location.protocol === "https:" ? "wss" : "ws";
  return `${proto}://${window.location.host}/ws/tiendas/${slug}/live/`;
}

/** URL del canal por el que el vendedor envía su video (solo con la clave del live). */
export function urlTransmision(clave: string): string {
  const proto = window.location.protocol === "https:" ? "wss" : "ws";
  return `${proto}://${window.location.host}/ws/transmision/${clave}/`;
}

/** URL del canal por el que el comprador recibe el video de una tienda. */
export function urlVideo(slug: string): string {
  const proto = window.location.protocol === "https:" ? "wss" : "ws";
  return `${proto}://${window.location.host}/ws/tiendas/${slug}/video/`;
}
