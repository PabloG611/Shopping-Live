import { useEffect, useRef, useState } from "react";
import { urlLiveSocket, type LiveEvento } from "../api";

export type EstadoConexion = "conectando" | "en_vivo" | "reconectando" | "sin_canal";

const ESPERA_MAX_MS = 10_000;

/**
 * Se suscribe al canal de tiempo real de una tienda y llama a `onEvento` por cada aviso.
 * Si el canal se cae, reintenta con espera creciente (hasta 10 s). El REST sigue siendo
 * la fuente de verdad: quien usa este hook debe volver a leer los datos al recibir un evento.
 */
export function useLiveSocket(slug: string | null, onEvento: (e: LiveEvento) => void): EstadoConexion {
  const [estado, setEstado] = useState<EstadoConexion>("conectando");
  const cb = useRef(onEvento);
  cb.current = onEvento;

  useEffect(() => {
    if (!slug) {
      setEstado("sin_canal");
      return;
    }
    let ws: WebSocket | null = null;
    let espera = 500;
    let timer: number | undefined;
    let cerrado = false;

    const conectar = () => {
      setEstado((e) => (e === "en_vivo" ? "reconectando" : "conectando"));
      ws = new WebSocket(urlLiveSocket(slug));
      ws.onopen = () => {
        espera = 500;
        setEstado("en_vivo");
      };
      ws.onmessage = (msg) => {
        try {
          cb.current(JSON.parse(msg.data) as LiveEvento);
        } catch {
          /* mensaje malformado: se ignora, el REST corrige */
        }
      };
      ws.onclose = () => {
        if (cerrado) return;
        setEstado("reconectando");
        timer = window.setTimeout(conectar, espera);
        espera = Math.min(espera * 2, ESPERA_MAX_MS);
      };
    };

    conectar();
    return () => {
      cerrado = true;
      if (timer) window.clearTimeout(timer);
      ws?.close();
    };
  }, [slug]);

  return estado;
}
