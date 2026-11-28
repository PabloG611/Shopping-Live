"""
API de tiendas.

Reglas de acceso (cierran SL-S01 y SL-S02):
- Anónimo y cualquier usuario: ven solo tiendas ACTIVAS.
- Vendedor: ve y edita SOLO su propia tienda (PerfilTienda propietario). No puede cambiar `estado`.
- Admin (is_staff): ve todas y es el único que aprueba o suspende (R3.1).
- Crear tienda pasa por TiendaService.crear_con_propietario (R3.5: una por persona).
- No hay borrado por API en v1.
"""
from django.db.models import Q
from rest_framework.decorators import action
from rest_framework.permissions import BasePermission, IsAdminUser, SAFE_METHODS

from core.base_viewset import BaseViewSet
from core.response_builder import ResponseBuilder
from tiendas.models import PerfilTienda, Tienda
from tiendas.serializers import TiendaSerializer
from tiendas.services.tienda_service import TiendaService


def _es_propietario(usuario, tienda) -> bool:
    return PerfilTienda.objects.filter(
        usuario=usuario, tienda=tienda, rol=PerfilTienda.Rol.PROPIETARIO
    ).exists()


class PuedeVerOEditarTienda(BasePermission):
    """Lectura: tienda activa o propietario/admin. Escritura: solo propietario."""

    def has_object_permission(self, request, view, obj):
        user = request.user
        if user.is_staff and request.method in SAFE_METHODS:
            return True  # el admin lee todas; escribir sigue siendo solo del propietario
        if request.method in SAFE_METHODS:
            return obj.estado == Tienda.Estado.ACTIVA or _es_propietario(user, obj)
        return _es_propietario(user, obj)


class TiendaViewSet(BaseViewSet):
    serializer_class = TiendaSerializer
    lookup_field = "slug"
    permission_classes = [PuedeVerOEditarTienda]
    # Sin DELETE en v1.
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        user = self.request.user
        qs = Tienda.objects.all()
        if user.is_staff:
            return qs
        if user.is_authenticated:
            return qs.filter(
                Q(estado=Tienda.Estado.ACTIVA) | Q(perfiles__usuario=user, perfiles__rol=PerfilTienda.Rol.PROPIETARIO)
            ).distinct()
        return qs.filter(estado=Tienda.Estado.ACTIVA)

    def create(self, request, *args, **kwargs):
        if not request.user.is_authenticated:
            return ResponseBuilder.unauthorized("Debes iniciar sesión para crear una tienda.")
        ser = self.get_serializer(data=request.data)
        ser.is_valid(raise_exception=True)
        tienda = TiendaService.crear_con_propietario(
            usuario=request.user,
            nombre=ser.validated_data["nombre"],
            descripcion=ser.validated_data.get("descripcion", ""),
        )
        return ResponseBuilder.created("Tienda creada. Queda en borrador hasta aprobación.", self.get_serializer(tienda).data)

    @action(detail=True, methods=["post"], permission_classes=[IsAdminUser], url_path="aprobar")
    def aprobar(self, request, slug=None):
        """R3.1: solo la plataforma (admin) activa una tienda."""
        tienda = self.get_object()
        tienda = TiendaService.activar(tienda)
        return ResponseBuilder.success("Tienda aprobada", self.get_serializer(tienda).data)
