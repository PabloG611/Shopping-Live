from django.shortcuts import get_object_or_404
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated

from core.base_view import BaseAPIView
from core.response_builder import ResponseBuilder
from catalogo import services
from catalogo.models import Producto
from catalogo.serializers import ProductoSerializer
from tiendas.models import Tienda


class ProductosTiendaView(BaseAPIView):
    """GET: productos de una tienda (solo si está activa, o si eres su propietario).
    POST: publicar producto con sus tallas (solo propietario)."""

    def get_permissions(self):
        return [AllowAny()] if self.request.method == "GET" else [IsAuthenticated()]

    def get(self, request, slug):
        tienda = get_object_or_404(Tienda, slug=slug)
        if tienda.estado != Tienda.Estado.ACTIVA and not (
            request.user.is_authenticated and services.es_propietario(request.user, tienda)
        ):
            return ResponseBuilder.not_found("Tienda no encontrada")
        qs = Producto.objects.filter(tienda=tienda, activo=True).prefetch_related("variantes")
        return ResponseBuilder.success("Productos", ProductoSerializer(qs, many=True).data)

    def post(self, request, slug):
        tienda = get_object_or_404(Tienda, slug=slug)
        ser = ProductoSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        datos = {k: v for k, v in ser.validated_data.items() if k != "variantes"}
        producto = services.crear_producto(
            usuario=request.user, tienda=tienda, datos=datos, variantes=ser.validated_data["variantes"]
        )
        return ResponseBuilder.created("Producto publicado", ProductoSerializer(producto).data)


class ApartarVarianteView(BaseAPIView):
    """R2.3: aparta una unidad de la talla por la ventana de pago."""
    permission_classes = [IsAuthenticated]

    def post(self, request, variante_id):
        reserva = services.apartar(usuario=request.user, variante_id=variante_id)
        return ResponseBuilder.created(
            "Unidad apartada. Tienes un tiempo limitado para pagar.",
            {"reserva_id": reserva.id, "expira_en": reserva.expira_en.isoformat(), "estado": reserva.estado},
        )


class MisReservasView(BaseAPIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        data = [
            {
                "reserva_id": r.id,
                "producto": r.variante.producto.nombre,
                "talla": r.variante.talla,
                "expira_en": r.expira_en.isoformat(),
            }
            for r in services.reservas_vigentes_de(request.user)
        ]
        return ResponseBuilder.success("Tus apartados", data)


class ConfirmarPagoView(BaseAPIView):
    """SIMULACIÓN hasta conectar la pasarela: solo admin confirma pagos."""
    permission_classes = [IsAdminUser]

    def post(self, request, reserva_id):
        reserva = services.confirmar_pago(reserva_id)
        return ResponseBuilder.success("Pago confirmado", {"reserva_id": reserva.id, "estado": reserva.estado})
