"""Video en vivo entre navegadores (WebRTC, una conexión directa por comprador).

El servidor NO toca el video. Solo reenvía la señalización (ofertas, respuestas y candidatos
de red) entre el vendedor y cada comprador, por WebSocket. El video viaja directo entre
los dos navegadores, sin proveedores externos.

Mensajes JSON:
- Servidor → comprador, al conectar: {"origen": "servidor", "datos": {"tipo": "id", "id": <id>}}
  El id lo asigna el servidor; el comprador lo usa para filtrar lo que le llega.
- Comprador → vendedor: {"datos": {...}}. El servidor pone origen = id del comprador
  (no lo puede falsear) y destino = "vendedor".
- Vendedor → comprador: {"destino": <id del comprador> | "todos", "datos": {...}}.
  El servidor pone origen = "vendedor".

Tipos de datos:
- Comprador: unirse, respuesta, candidato, adios.
- Vendedor a un comprador: oferta, candidato.
- Vendedor a todos: vendedor_listo (empezó a transmitir), fin (terminó o se cortó).
"""
import json

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer

from lives.models import Live
from lives.realtime import grupo_video
from tiendas.models import Tienda

MAX_SENAL = 64 * 1024  # bytes: una oferta SDP ocupa pocos KB
TIPOS_COMPRADOR = {"unirse", "respuesta", "candidato", "adios"}
TIPOS_VENDEDOR_A_COMPRADOR = {"oferta", "candidato"}
TIPOS_VENDEDOR_A_TODOS = {"vendedor_listo", "fin"}


@database_sync_to_async
def _live_por_clave(clave: str):
    return (
        Live.objects.select_related("tienda")
        .filter(clave_transmision=clave, estado=Live.Estado.EN_VIVO)
        .first()
    )


@database_sync_to_async
def _live_de_tienda(slug: str):
    tienda = Tienda.objects.filter(slug=slug, estado=Tienda.Estado.ACTIVA).first()
    if tienda is None:
        return None
    return Live.objects.filter(tienda=tienda, estado=Live.Estado.EN_VIVO).first()


def _leer_senal(text_data):
    """Devuelve el mensaje como dict, o None si no es una señal válida."""
    if text_data is None or len(text_data) > MAX_SENAL:
        return None
    try:
        msg = json.loads(text_data)
    except ValueError:
        return None
    if not isinstance(msg, dict) or not isinstance(msg.get("datos"), dict):
        return None
    return msg


class TransmisionConsumer(AsyncWebsocketConsumer):
    """El vendedor envía la señalización. La clave del live lo autoriza; no hay otro acceso."""

    async def connect(self):
        clave = self.scope["url_route"]["kwargs"]["clave"]
        self.live = await _live_por_clave(clave)
        if self.live is None:
            await self.close(code=4403)
            return
        self.grupo = grupo_video(self.live.tienda.slug)
        await self.channel_layer.group_add(self.grupo, self.channel_name)
        await self.accept()

    async def disconnect(self, code):
        if hasattr(self, "grupo"):
            await self.channel_layer.group_send(
                self.grupo, {"type": "video.senal", "origen": "vendedor", "destino": "todos", "datos": {"tipo": "fin"}}
            )
            await self.channel_layer.group_discard(self.grupo, self.channel_name)

    async def receive(self, text_data=None, bytes_data=None):
        msg = _leer_senal(text_data)
        if msg is None:
            return
        datos = msg["datos"]
        tipo = datos.get("tipo")
        destino = msg.get("destino")
        if destino == "todos":
            if tipo not in TIPOS_VENDEDOR_A_TODOS:
                return
        elif isinstance(destino, str) and tipo in TIPOS_VENDEDOR_A_COMPRADOR:
            pass  # destino = channel name de un comprador
        else:
            return
        await self.channel_layer.group_send(
            self.grupo, {"type": "video.senal", "origen": "vendedor", "destino": destino, "datos": datos}
        )

    async def video_senal(self, event):
        # Solo recibe lo que los compradores le envían (destino "vendedor").
        if event["destino"] == "vendedor" and event["origen"] != "vendedor":
            await self.send(text_data=json.dumps({"origen": event["origen"], "datos": event["datos"]}))


class VisorConsumer(AsyncWebsocketConsumer):
    """El comprador negocia su conexión con el vendedor. Nunca ve señales de otros compradores."""

    async def connect(self):
        slug = self.scope["url_route"]["kwargs"]["slug"]
        live = await _live_de_tienda(slug)
        if live is None:
            await self.close(code=4404)
            return
        self.grupo = grupo_video(slug)
        await self.channel_layer.group_add(self.grupo, self.channel_name)
        await self.accept()
        await self.send(
            text_data=json.dumps({"origen": "servidor", "datos": {"tipo": "id", "id": self.channel_name}})
        )

    async def disconnect(self, code):
        if hasattr(self, "grupo"):
            await self.channel_layer.group_send(
                self.grupo,
                {"type": "video.senal", "origen": self.channel_name, "destino": "vendedor", "datos": {"tipo": "adios"}},
            )
            await self.channel_layer.group_discard(self.grupo, self.channel_name)

    async def receive(self, text_data=None, bytes_data=None):
        msg = _leer_senal(text_data)
        if msg is None or msg["datos"].get("tipo") not in TIPOS_COMPRADOR:
            return
        await self.channel_layer.group_send(
            self.grupo,
            {"type": "video.senal", "origen": self.channel_name, "destino": "vendedor", "datos": msg["datos"]},
        )

    async def video_senal(self, event):
        if event["origen"] == self.channel_name:
            return
        if event["destino"] not in (self.channel_name, "todos"):
            return
        await self.send(text_data=json.dumps({"origen": event["origen"], "datos": event["datos"]}))
