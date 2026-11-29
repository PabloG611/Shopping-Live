from django.shortcuts import get_object_or_404
from rest_framework.permissions import AllowAny, IsAuthenticated

from core.base_view import BaseAPIView
from core.response_builder import ResponseBuilder
from lives import services
from lives.models import Live
from tiendas.models import Tienda


def _live_json(live: Live | None) -> dict:
    # "activo" depende del ESTADO, no de que el objeto exista: un live finalizado no está activo.
    if live is None or live.estado != Live.Estado.EN_VIVO:
        return {"activo": False}
    return {
        "activo": True,
        "live_id": live.id,
        "producto_en_vista": live.producto_en_vista_id,
        "iniciado_en": live.iniciado_en.isoformat(),
    }


class LivesActivosView(BaseAPIView):
    """Público: tiendas que están en vivo ahora."""
    permission_classes = [AllowAny]

    def get(self, request):
        data = []
        for l in services.activos_publicos():
            vista = l.producto_en_vista
            data.append({
                "tienda": {"slug": l.tienda.slug, "nombre": l.tienda.nombre},
                "producto_en_vista": l.producto_en_vista_id,
                "vista": (
                    {"nombre": vista.nombre, "precio": str(vista.precio)} if vista is not None and vista.activo else None
                ),
                "total_productos": l.tienda.productos.filter(activo=True).count(),
                "iniciado_en": l.iniciado_en.isoformat(),
            })
        return ResponseBuilder.success("Lives activos", data)


class LiveTiendaView(BaseAPIView):
    """Público: estado del live de una tienda activa."""
    permission_classes = [AllowAny]

    def get(self, request, slug):
        tienda = get_object_or_404(Tienda, slug=slug, estado=Tienda.Estado.ACTIVA)
        return ResponseBuilder.success("Estado del live", _live_json(services.live_activo(tienda)))


class _AccionLiveView(BaseAPIView):
    """Base de las acciones del propietario sobre su live."""
    permission_classes = [IsAuthenticated]

    def get_tienda(self, slug) -> Tienda:
        return get_object_or_404(Tienda, slug=slug)


class IniciarLiveView(_AccionLiveView):
    def post(self, request, slug):
        live = services.iniciar(usuario=request.user, tienda=self.get_tienda(slug))
        return ResponseBuilder.created("Live iniciado", _live_json(live))


class FinalizarLiveView(_AccionLiveView):
    def post(self, request, slug):
        live = services.finalizar(usuario=request.user, tienda=self.get_tienda(slug))
        return ResponseBuilder.success("Live finalizado", _live_json(live))


class PresentarProductoView(_AccionLiveView):
    def post(self, request, slug):
        producto_id = request.data.get("producto_id")
        if not isinstance(producto_id, int):
            from core.exceptions import ValidationError
            raise ValidationError("Indica el producto a presentar.", code="PRODUCTO_REQUERIDO")
        live = services.presentar(usuario=request.user, tienda=self.get_tienda(slug), producto_id=producto_id)
        return ResponseBuilder.success("Producto en vista", _live_json(live))


class ClaveTransmisionView(_AccionLiveView):
    """Solo el propietario: la clave con la que su navegador envía el video."""

    def get(self, request, slug):
        clave = services.clave_transmision(usuario=request.user, tienda=self.get_tienda(slug))
        return ResponseBuilder.success("Clave de transmisión", {"clave": clave})
