import { useEffect, useRef, useState } from "react";
import { urlVideo } from "../api";
import { servidoresRed, type Senal } from "./red";

/**
 * Video del comprador por WebRTC: una conexión directa con el vendedor.
 * El servidor solo reenvía la señalización (oferta, respuesta, candidatos). El audio y el
 * video llegan juntos en un mismo flujo. Empieza silenciado (los navegadores lo exigen)
 * y el comprador activa el sonido con un toque.
 */
export function VideoVisor({ slug }: { slug: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [estado, setEstado] = useState<"conectando" | "en_vivo" | "sin_senal">("conectando");
  const [sonido, setSonido] = useState(false);

  useEffect(() => {
    let cerrado = false;
    let pc: RTCPeerConnection | null = null;
    let pendientes: RTCIceCandidateInit[] = [];
    let remotaLista = false;

    const ws = new WebSocket(urlVideo(slug));

    const enviar = (datos: object) => {
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ datos }));
    };

    const cerrarPc = () => {
      pc?.close();
      pc = null;
      remotaLista = false;
      pendientes = [];
      if (video.current) video.current.srcObject = null;
    };

    const nuevaPc = () => {
      cerrarPc();
      const conexion = new RTCPeerConnection({ iceServers: servidoresRed() });
      pc = conexion;
      conexion.ontrack = (e) => {
        if (!video.current) return;
        // Audio y video llegan en el mismo flujo: se reproducen juntos.
        video.current.srcObject = e.streams[0] ?? new MediaStream([e.track]);
        // Reproducir explícitamente: el autoplay no siempre arranca con un flujo WebRTC.
        void video.current.play().catch(() => undefined);
      };
      conexion.onicecandidate = (e) => {
        if (e.candidate) enviar({ tipo: "candidato", candidato: e.candidate.toJSON() });
      };
      conexion.onconnectionstatechange = () => {
        if (conexion.connectionState === "connected") setEstado("en_vivo");
        if (conexion.connectionState === "failed" || conexion.connectionState === "closed") {
          if (pc === conexion) setEstado("sin_senal");
        }
      };
      return conexion;
    };

    // Pedir unirse a la transmisión (el vendedor responderá con una oferta).
    const unirse = () => enviar({ tipo: "unirse" });

    ws.onmessage = async (e) => {
      if (cerrado) return;
      const msg = JSON.parse(e.data as string) as Senal;
      const d = msg.datos;

      if (d.tipo === "id") {
        // El servidor nos asigna un id para que el vendedor nos responda solo a nosotros.
        unirse();
        return;
      }
      if (d.tipo === "vendedor_listo") {
        unirse();
        return;
      }
      if (d.tipo === "fin") {
        cerrarPc();
        setEstado("sin_senal");
        return;
      }
      if (d.tipo === "oferta" && d.sdp) {
        const conexion = nuevaPc();
        await conexion.setRemoteDescription({ type: "offer", sdp: d.sdp });
        remotaLista = true;
        for (const c of pendientes) await conexion.addIceCandidate(c).catch(() => undefined);
        pendientes = [];
        const respuesta = await conexion.createAnswer();
        await conexion.setLocalDescription(respuesta);
        enviar({ tipo: "respuesta", sdp: respuesta.sdp });
        return;
      }
      if (d.tipo === "candidato" && d.candidato) {
        if (pc && remotaLista) await pc.addIceCandidate(d.candidato).catch(() => undefined);
        else pendientes.push(d.candidato);
      }
    };

    ws.onclose = () => {
      if (cerrado) return;
      cerrarPc();
      setEstado("sin_senal");
    };

    return () => {
      cerrado = true;
      cerrarPc();
      ws.close();
    };
  }, [slug]);

  const activarSonido = () => {
    setSonido(true);
    if (video.current) {
      video.current.muted = false;
      void video.current.play().catch(() => undefined);
    }
  };

  return (
    <div className="visor">
      <video ref={video} autoPlay playsInline muted={!sonido} className="visor__video" />
      {estado !== "en_vivo" && (
        <p className="visor__estado">
          {estado === "conectando" && "Conectando con la transmisión…"}
          {estado === "sin_senal" && "Sin señal por ahora"}
        </p>
      )}
      {estado === "en_vivo" && !sonido && (
        <button type="button" className="visor__sonido" onClick={activarSonido}>
          Activar sonido
        </button>
      )}
    </div>
  );
}
