"""
Crea cuentas de demostración para probar los tres roles en local.
SOLO para desarrollo: las contraseñas son públicas en este archivo.
Idempotente: se puede correr varias veces.
"""
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

from cuentas.services import registrar
from tiendas.models import Tienda
from tiendas.services.tienda_service import TiendaService

DEMO = {
    "admin": ("admin@demo.local", "Admin#Demo2026"),
    "comprador": ("comprador@demo.local", "Compra#Demo2026"),
    "vendedor": ("vendedor@demo.local", "Vende#Demo2026"),
    "vendedor2": ("vendedor2@demo.local", "Vende2#Demo2026"),
}


class Command(BaseCommand):
    help = "Crea usuarios demo (admin, comprador, vendedor x2) para probar el acceso por rol."

    def handle(self, *args, **opts):
        Usuario = get_user_model()

        admin, _ = Usuario.objects.get_or_create(username="admin", defaults={"email": DEMO["admin"][0]})
        admin.is_staff = admin.is_superuser = True
        admin.email = DEMO["admin"][0]
        admin.set_password(DEMO["admin"][1])
        admin.save()

        if not Usuario.objects.filter(username="comprador").exists():
            registrar(username="comprador", email=DEMO["comprador"][0], password=DEMO["comprador"][1], rol="comprador")

        if not Usuario.objects.filter(username="vendedor").exists():
            registrar(username="vendedor", email=DEMO["vendedor"][0], password=DEMO["vendedor"][1],
                      rol="vendedor", nombre_tienda="Moda Demo")

        if not Usuario.objects.filter(username="vendedor2").exists():
            u = registrar(username="vendedor2", email=DEMO["vendedor2"][0], password=DEMO["vendedor2"][1],
                          rol="vendedor", nombre_tienda="Tienda Activa Demo")
            TiendaService.activar(Tienda.objects.get(perfiles__usuario=u))

        # Catálogo de prueba en la tienda activa (vendedor2), para la sala en vivo.
        from catalogo.models import Producto
        from catalogo.services import crear_producto
        tienda_activa = Tienda.objects.get(slug="tienda-activa-demo")
        if not Producto.objects.filter(tienda=tienda_activa).exists():
            dueno = Usuario.objects.get(username="vendedor2")
            crear_producto(usuario=dueno, tienda=tienda_activa,
                           datos={"nombre": "Camiseta roja", "precio": "64000.00", "precio_antes": "80000.00"},
                           variantes=[{"talla": "S", "stock_total": 4}, {"talla": "M", "stock_total": 6}])
            crear_producto(usuario=dueno, tienda=tienda_activa,
                           datos={"nombre": "Buzo negro oversize", "precio": "139000.00"},
                           variantes=[{"talla": "L", "stock_total": 3}])

        self.stdout.write(self.style.SUCCESS("Usuarios demo listos (solo local):"))
        for user, (mail, pwd) in DEMO.items():
            self.stdout.write(f"  {user:<10} contraseña: {pwd}   ({mail})")
