"""
Reglas de stock y reservas (R2.3–R2.8). Toda operación que cambia stock va aquí,
dentro de una transacción con bloqueo de fila. Las vistas solo delegan.
"""
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from core.exceptions import ConflictError, NotFoundError, PermissionDeniedError, ValidationError
from catalogo.models import Producto, Reserva, Variante
from lives.realtime import emitir
from lives.services import live_activo
from tiendas.models import Tienda
from tiendas.permisos import es_propietario

# R2.3: la ventana la define la tienda. Por ahora un valor global configurable.
VENTANA_RESERVA = timedelta(seconds=getattr(settings, "RESERVA_VENTANA_SEGUNDOS", 120))


def expirar_vencidas(ahora=None) -> int:
    """R2.6: libera las reservas sin pago dentro de la ventana. Idempotente."""
    ahora = ahora or timezone.now()
    return Reserva.objects.filter(
        estado=Reserva.Estado.ACTIVA, expira_en__lte=ahora
    ).update(estado=Reserva.Estado.EXPIRADA)


def disponibles(variante: Variante, ahora=None) -> int:
    """Unidades que se pueden apartar ahora mismo."""
    ahora = ahora or timezone.now()
    apartadas = variante.reservas.filter(
        estado=Reserva.Estado.ACTIVA, expira_en__gt=ahora
    ).count()
    return max(0, variante.stock_total - variante.vendidas - apartadas)


@transaction.atomic
def crear_producto(*, usuario, tienda: Tienda, datos: dict, variantes: list[dict]) -> Producto:
    if not es_propietario(usuario, tienda):
        raise PermissionDeniedError("Solo el propietario de la tienda puede publicar productos.")
    if not variantes:
        raise ValidationError("Un producto necesita al menos una talla.", code="SIN_VARIANTES")
    producto = Producto.objects.create(tienda=tienda, **datos)
    for v in variantes:
        Variante.objects.create(producto=producto, talla=v["talla"], stock_total=v["stock_total"])
    return producto


@transaction.atomic
def apartar(*, usuario, variante_id: int) -> Reserva:
    """R2.3 + R2.5 + R2.8: aparta una unidad si queda, con bloqueo para no sobreventa."""
    expirar_vencidas()
    try:
        variante = Variante.objects.select_for_update().select_related("producto__tienda").get(pk=variante_id)
    except Variante.DoesNotExist as exc:
        raise NotFoundError("Esa talla no existe.") from exc

    tienda = variante.producto.tienda
    if tienda.estado != Tienda.Estado.ACTIVA or not variante.producto.activo:
        # R3.1: una tienda sin aprobación no vende.
        raise ConflictError("Este producto no está disponible para venta.", code="NO_DISPONIBLE")
    if live_activo(tienda) is None:
        # Regla del live: la compra ocurre dentro de una transmisión activa.
        raise ConflictError("La tienda no está en vivo en este momento.", code="SIN_LIVE")
    if disponibles(variante) < 1:
        raise ConflictError("Ya no quedan unidades de esta talla.", code="SIN_STOCK")

    reserva = Reserva.objects.create(
        variante=variante,
        usuario=usuario,
        expira_en=timezone.now() + VENTANA_RESERVA,
    )
    emitir(tienda.slug, {"tipo": "stock", "variante_id": variante.id, "evento": "apartada"})
    return reserva


@transaction.atomic
def confirmar_pago(reserva_id: int) -> Reserva:
    """Convierte una reserva vigente en venta. Hoy lo dispara un admin (simulación);
    la conciliación real con la pasarela (R4.4) se conectará después."""
    try:
        reserva = Reserva.objects.select_for_update().get(pk=reserva_id)
    except Reserva.DoesNotExist as exc:
        raise NotFoundError("La reserva no existe.") from exc

    if reserva.estado != Reserva.Estado.ACTIVA:
        raise ConflictError("La reserva ya no está activa.", code="RESERVA_NO_ACTIVA")
    if reserva.expira_en <= timezone.now():
        reserva.estado = Reserva.Estado.EXPIRADA
        reserva.save(update_fields=["estado"])
        raise ConflictError("La reserva expiró antes del pago.", code="RESERVA_EXPIRADA")

    variante = Variante.objects.select_for_update().get(pk=reserva.variante_id)
    variante.vendidas += 1
    variante.save(update_fields=["vendidas"])
    reserva.estado = Reserva.Estado.PAGADA
    reserva.save(update_fields=["estado"])
    emitir(variante.producto.tienda.slug, {"tipo": "stock", "variante_id": variante.id, "evento": "vendida"})
    return reserva


def reservas_vigentes_de(usuario):
    ahora = timezone.now()
    return Reserva.objects.filter(
        usuario=usuario, estado=Reserva.Estado.ACTIVA, expira_en__gt=ahora
    ).select_related("variante__producto")
