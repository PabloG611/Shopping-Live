"""Permisos de tienda compartidos por catálogo y lives (sin depender de ninguno de ellos)."""
from tiendas.models import PerfilTienda, Tienda


def es_propietario(usuario, tienda: Tienda) -> bool:
    return PerfilTienda.objects.filter(
        usuario=usuario, tienda=tienda, rol=PerfilTienda.Rol.PROPIETARIO
    ).exists()
