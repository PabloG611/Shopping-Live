/**
 * Servidores de red para WebRTC (STUN / TURN). Se configuran en build con VITE_ICE_SERVERS
 * como JSON, por ejemplo: [{"urls":"turn:mi-servidor:3478","username":"u","credential":"p"}].
 * Sin configurar, solo se usan candidatos locales: sirve en la misma red, pero entre redes
 * distintas hace falta un TURN propio (en el mismo Hetzner, sin proveedor externo).
 */
export function servidoresRed(): RTCIceServer[] {
  const raw = import.meta.env.VITE_ICE_SERVERS as string | undefined;
  if (!raw) return [];
  try {
    const servidores = JSON.parse(raw) as RTCIceServer[];
    return Array.isArray(servidores) ? servidores : [];
  } catch {
    return [];
  }
}

/** Mensajes de señalización que llegan por el WebSocket de video. */
export interface Senal {
  origen: string;
  datos: {
    tipo: string;
    id?: string;
    sdp?: string;
    candidato?: RTCIceCandidateInit;
  };
}
