"""
Difusión en tiempo real. Los mensajes NO llevan datos personales (nada de nombres
de compradores): solo qué cambió. El cliente vuelve a leer el REST para el dato exacto.
"""
import logging

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.db import transaction

logger = logging.getLogger(__name__)


def grupo_de_tienda(slug: str) -> str:
    return f"live.{slug}"


def grupo_video(slug: str) -> str:
    return f"video.{slug}"


def emitir(slug: str, evento: dict) -> None:
    """Envía el evento al grupo de la tienda cuando la transacción actual se confirme.
    Si el canal no está disponible, la operación de negocio NO falla: solo se registra."""

    def _enviar():
        capa = get_channel_layer()
        if capa is None:
            return
        try:
            async_to_sync(capa.group_send)(grupo_de_tienda(slug), {"type": "live.evento", "evento": evento})
        except Exception:  # noqa: BLE001 - el tiempo real es best-effort; el REST es la verdad
            logger.exception("No se pudo emitir evento de live a %s", slug)

    transaction.on_commit(_enviar)
