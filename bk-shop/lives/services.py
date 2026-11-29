"""
Reglas del live (R3.1, R3.3). Solo el propietario de la tienda controla su live.
"""
import secrets

from django.db import IntegrityError, transaction
from django.utils import timezone

from catalogo.models import Producto
from core.exceptions import ConflictError, NotFoundError, PermissionDeniedError
from lives.models import Live
from lives.realtime import emitir
from tiendas.models import Tienda
from tiendas.permisos import es_propietario


def live_activo(tienda: Tienda):
    return Live.objects.filter(tienda=tienda, estado=Live.Estado.EN_VIVO).select_related("producto_en_vista").first()


def _exigir_propietario(usuario, tienda: Tienda) -> None:
    if not es_propietario(usuario, tienda):
        raise PermissionDeniedError("Solo el propietario de la tienda puede controlar el live.")


def _estado(live: Live | None) -> dict:
    if live is None:
        return {"activo": False, "producto_en_vista": None}
    return {
        "activo": True,
        "live_id": live.id,
        "producto_en_vista": live.producto_en_vista_id,
        "iniciado_en": live.iniciado_en.isoformat(),
    }


@transaction.atomic
def iniciar(*, usuario, tienda: Tienda) -> Live:
    _exigir_propietario(usuario, tienda)
    if tienda.estado != Tienda.Estado.ACTIVA:
        # R3.1: sin aprobación de la plataforma no se transmite ni se vende.
        raise ConflictError("Tu tienda aún no está aprobada para transmitir.", code="TIENDA_NO_APROBADA")
    if live_activo(tienda):
        raise ConflictError("Ya tienes un live activo.", code="LIVE_YA_ACTIVO")
    try:
        with transaction.atomic():
            live = Live.objects.create(tienda=tienda, clave_transmision=secrets.token_urlsafe(24))
    except IntegrityError as exc:  # carrera: dos inicios a la vez; la BD lo impide
        raise ConflictError("Ya tienes un live activo.", code="LIVE_YA_ACTIVO") from exc
    emitir(tienda.slug, {"tipo": "live", **_estado(live)})
    return live


@transaction.atomic
def presentar(*, usuario, tienda: Tienda, producto_id: int) -> Live:
    _exigir_propietario(usuario, tienda)
    live = live_activo(tienda)
    if live is None:
        raise ConflictError("Inicia el live antes de presentar productos.", code="SIN_LIVE")
    try:
        producto = Producto.objects.get(pk=producto_id, tienda=tienda, activo=True)
    except Producto.DoesNotExist as exc:
        raise NotFoundError("Ese producto no está publicado en tu tienda.") from exc
    live.producto_en_vista = producto
    live.save(update_fields=["producto_en_vista"])
    emitir(tienda.slug, {"tipo": "live", **_estado(live)})
    return live


@transaction.atomic
def finalizar(*, usuario, tienda: Tienda) -> Live:
    _exigir_propietario(usuario, tienda)
    live = live_activo(tienda)
    if live is None:
        raise ConflictError("No hay un live activo.", code="SIN_LIVE")
    live.estado = Live.Estado.FINALIZADO
    live.finalizado_en = timezone.now()
    live.save(update_fields=["estado", "finalizado_en"])
    emitir(tienda.slug, {"tipo": "live", **_estado(None)})
    return live


def activos_publicos():
    """Tiendas que están en vivo ahora mismo (vista pública del comprador)."""
    return (
        Live.objects.filter(estado=Live.Estado.EN_VIVO, tienda__estado=Tienda.Estado.ACTIVA)
        .select_related("tienda", "producto_en_vista")
    )


def clave_transmision(*, usuario, tienda: Tienda) -> str:
    """Clave del live activo. Solo la ve el propietario (la usa su navegador para transmitir)."""
    _exigir_propietario(usuario, tienda)
    live = live_activo(tienda)
    if live is None:
        raise ConflictError("Inicia el live antes de transmitir.", code="SIN_LIVE")
    return live.clave_transmision
