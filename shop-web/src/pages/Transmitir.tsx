import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "../../../packages/ui-web/src";
import { api, ApiError, urlTransmision } from "../api";
import { servidoresRed, type Senal } from "../live/red";
import { useSesion } from "../sesion";

/**
 * Transmisión desde el navegador del vendedor, por WebRTC (sin proveedores externos).
 * Captura cámara y micrófono. Cada comprador que se une recibe su propia conexión directa:
 * el servidor solo reenvía la señalización (oferta, respuesta, candidatos).
 * El live debe estar iniciado desde el Estudio.
 */

interface Par {
  pc: RTCPeerConnection;
  pendientes: RTCIceCandidateInit[];
  remotaLista: boolean;
}

export function Transmitir() {
  const { usuario, token } = useSesion();
  const slug = usuario?.tienda?.slug ?? null;
  const [estado, setEstado] = useState<"listo" | "transmitiendo" | "detenida">("listo");
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [espectadores, setEspectadores] = useState(0);
  const vista = useRef<HTMLVideoElement>(null);
  const socket = useRef<WebSocket | null>(null);
  const flujo = useRef<MediaStream | null>(null);
  const pares = useRef(new Map<string, Par>());

  function enviar(destino: string, datos: object) {
    const ws = socket.current;
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ destino, datos }));
  }

  function actualizarEspectadores() {
    setEspectadores(pares.current.size);
  }

  function cerrarPar(origen: string) {
    pares.current.get(origen)?.pc.close();
    pares.current.delete(origen);
    actualizarEspectadores();
  }

  function detener(motivo: "usuario" | "cierre" = "usuario") {
    pares.current.forEach((p) => p.pc.close());
    pares.current.clear();
    actualizarEspectadores();
    socket.current?.close();
    flujo.current?.getTracks().forEach((t) => t.stop());
    socket.current = null;
    flujo.current = null;
    if (vista.current) vista.current.srcObject = null;
    if (motivo === "usuario") {
      setEstado("listo");
      setMensaje("Transmisión terminada.");
    }
  }

  // Al salir de la página, se apaga la cámara.
  useEffect(() => () => detener("cierre"), []);

  // Un comprador se une: se crea su conexión y se le envía la oferta con audio y video.
  async function atenderComprador(origen: string) {
    const stream = flujo.current;
    if (!stream) return;
    cerrarPar(origen);
    const pc = new RTCPeerConnection({ iceServers: servidoresRed() });
    const par: Par = { pc, pendientes: [], remotaLista: false };
    pares.current.set(origen, par);
    stream.getTracks().forEach((t) => pc.addTrack(t, stream));
    pc.onicecandidate = (e) => {
      if (e.candidate) enviar(origen, { tipo: "candidato", candidato: e.candidate.toJSON() });
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") cerrarPar(origen);
    };
    actualizarEspectadores();
    const oferta = await pc.createOffer();
    await pc.setLocalDescription(oferta);
    enviar(origen, { tipo: "oferta", sdp: oferta.sdp });
  }

  async function atenderSenal(msg: Senal) {
    const origen = msg.origen;
    const d = msg.datos;
    if (d.tipo === "unirse") {
      await atenderComprador(origen);
      return;
    }
    if (d.tipo === "adios") {
      cerrarPar(origen);
      return;
    }
    const par = pares.current.get(origen);
    if (!par) return;
    if (d.tipo === "respuesta" && d.sdp) {
      await par.pc.setRemoteDescription({ type: "answer", sdp: d.sdp });
      par.remotaLista = true;
      for (const c of par.pendientes) await par.pc.addIceCandidate(c).catch(() => undefined);
      par.pendientes = [];
      return;
    }
    if (d.tipo === "candidato" && d.candidato) {
      if (par.remotaLista) await par.pc.addIceCandidate(d.candidato).catch(() => undefined);
      else par.pendientes.push(d.candidato);
    }
  }

  async function empezar() {
    if (!token || !slug) return;
    setOcupado(true);
    setMensaje(null);
    try {
      const { data } = await api.claveTransmision(slug, token);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true,
      });
      flujo.current = stream;
      if (vista.current) vista.current.srcObject = stream;

      const ws = new WebSocket(urlTransmision(data.clave));
      socket.current = ws;
      ws.onopen = () => {
        setEstado("transmitiendo");
        // Avisa a los compradores que ya puedo recibirlos: ellos piden unirse.
        enviar("todos", { tipo: "vendedor_listo" });
      };
      ws.onmessage = (e) => {
        atenderSenal(JSON.parse(e.data as string) as Senal).catch(() => undefined);
      };
      ws.onclose = () => {
        if (flujo.current) {
          setEstado("detenida");
          setMensaje("Se cortó la conexión con el servidor. Puedes volver a empezar.");
          detener("cierre");
        }
      };
    } catch (e) {
      if (e instanceof ApiError) setMensaje(e.message);
      else if (e instanceof DOMException && e.name === "NotAllowedError")
        setMensaje("Debes permitir el acceso a la cámara y al micrófono.");
      else setMensaje(e instanceof Error ? e.message : "No se pudo iniciar la transmisión.");
    } finally {
      setOcupado(false);
    }
  }

  if (!usuario) return null;

  return (
    <main className="transmitir">
      <header className="transmitir__cabecera">
        <div>
          <p className="transmitir__eyebrow">Transmisión</p>
          <h1>{usuario.tienda?.nombre ?? "Mi live"}</h1>
        </div>
        <Link to="/estudio" className="transmitir__volver">Volver al estudio</Link>
      </header>

      <section className="transmitir__vista">
        <video ref={vista} autoPlay playsInline muted className="transmitir__video" />
        {estado === "listo" && <p className="transmitir__aviso">Tu cámara aparecerá aquí al empezar.</p>}
      </section>

      <div className="transmitir__controles">
        {estado !== "transmitiendo" ? (
          <Button size="lg" loading={ocupado} onClick={empezar}>Empezar a transmitir</Button>
        ) : (
          <Button size="lg" variant="danger" onClick={() => detener("usuario")}>Terminar transmisión</Button>
        )}
        {estado === "transmitiendo" && <span className="transmitir__en-vivo">● Transmitiendo · {espectadores} conectados</span>}
      </div>

      {mensaje && <p className="transmitir__aviso">{mensaje}</p>}
      <p className="transmitir__nota">
        El live debe estar iniciado desde el estudio. Usa Chrome, Edge o Safari actualizado.
      </p>
    </main>
  );
}
