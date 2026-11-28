"""
Cuentas de Shopping Live: comprador, vendedor (propietario de tienda) y admin.

Roles (sin modelo de usuario propio: se usa auth.User de Django):
- admin      → is_staff / is_superuser. Aprueba tiendas (R3.1).
- vendedor   → tiene una tienda como PROPIETARIO (R3.5: una sola).
- comprador  → cualquier cuenta; es el rol base.
Un admin no se registra por API: se crea con `createsuperuser` o `seed_demo`.
"""
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction

from core.exceptions import ConflictError, ValidationError
from tiendas.models import PerfilTienda
from tiendas.services.tienda_service import TiendaService

Usuario = get_user_model()

ROLES_REGISTRABLES = ("comprador", "vendedor")


def roles_de(usuario) -> list[str]:
    """Roles de la cuenta, del más alto al base: admin > vendedor > comprador."""
    roles = []
    if usuario.is_staff or usuario.is_superuser:
        roles.append("admin")
    if PerfilTienda.objects.filter(usuario=usuario, rol=PerfilTienda.Rol.PROPIETARIO).exists():
        roles.append("vendedor")
    roles.append("comprador")
    return roles


def resumen_usuario(usuario) -> dict:
    """Vista pública de la cuenta: nunca incluye hash de contraseña ni flags internos."""
    roles = roles_de(usuario)
    perfil = (
        PerfilTienda.objects.select_related("tienda")
        .filter(usuario=usuario, rol=PerfilTienda.Rol.PROPIETARIO)
        .first()
    )
    tienda = None
    if perfil:
        tienda = {
            "slug": perfil.tienda.slug,
            "nombre": perfil.tienda.nombre,
            "estado": perfil.tienda.estado,
        }
    return {
        "id": usuario.id,
        "username": usuario.username,
        "email": usuario.email,
        "roles": roles,
        "rol_principal": roles[0],
        "tienda": tienda,
    }


@transaction.atomic
def registrar(*, username: str, email: str, password: str, rol: str, nombre_tienda: str = "") -> Usuario:
    if rol not in ROLES_REGISTRABLES:
        raise ValidationError("El rol debe ser 'comprador' o 'vendedor'.", code="ROL_INVALIDO")
    if Usuario.objects.filter(username__iexact=username).exists():
        raise ConflictError("Ese nombre de usuario ya existe.", code="USUARIO_EXISTE")
    if Usuario.objects.filter(email__iexact=email).exists():
        raise ConflictError("Ese correo ya está registrado.", code="CORREO_EXISTE")
    if rol == "vendedor" and not nombre_tienda.strip():
        raise ValidationError("Un vendedor debe indicar el nombre de su tienda.", code="TIENDA_REQUERIDA")

    usuario = Usuario(username=username, email=email)
    try:
        validate_password(password, user=usuario)
    except DjangoValidationError as exc:
        raise ValidationError(" ".join(exc.messages), code="PASSWORD_DEBIL") from exc
    usuario.set_password(password)
    usuario.save()

    if rol == "vendedor":
        TiendaService.crear_con_propietario(usuario=usuario, nombre=nombre_tienda.strip())
    return usuario
