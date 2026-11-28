"""
WebSocket público de una tienda: el comprador se suscribe y recibe avisos de cambio.
Solo lectura: el cliente no puede enviar nada que altere el estado.
"""
from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer

from lives.realtime import grupo_de_tienda
from tiendas.models import Tienda


class LiveConsumer(AsyncJsonWebsocketConsumer):
    async def connect(self):
        self.slug = self.scope["url_route"]["kwargs"]["slug"]
        existe = await database_sync_to_async(
            Tienda.objects.filter(slug=self.slug, estado=Tienda.Estado.ACTIVA).exists
        )()
        if not existe:
            await self.close(code=4404)  # tienda inexistente o no activa: no se revela más
            return
        self.grupo = grupo_de_tienda(self.slug)
        await self.channel_layer.group_add(self.grupo, self.channel_name)
        await self.accept()

    async def disconnect(self, code):
        if hasattr(self, "grupo"):
            await self.channel_layer.group_discard(self.grupo, self.channel_name)

    async def receive_json(self, content, **kwargs):
        # Sin mensajes de cliente: el canal es de solo lectura.
        return

    async def live_evento(self, message):
        await self.send_json(message["evento"])
