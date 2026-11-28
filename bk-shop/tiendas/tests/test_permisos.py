"""
Pruebas de permisos y reglas de tienda (R3.1, R3.5, SL-S01, SL-S02).
Corren contra PostgreSQL real (pytest-django crea una base de prueba).
"""
import pytest
from rest_framework.test import APIClient

from core.exceptions import ConflictError
from cuentas.services import registrar
from tiendas.models import Tienda
from tiendas.services.tienda_service import TiendaService

PWD = "Clave-Segura-2026!"


def _usuario(username, rol="comprador", tienda=None):
    return registrar(
        username=username,
        email=f"{username}@test.local",
        password=PWD,
        rol=rol,
        nombre_tienda=tienda or "",
    )


def _cliente(usuario=None):
    c = APIClient()
    if usuario is not None:
        c.force_authenticate(user=usuario)
    return c


@pytest.fixture
def vendedor(db):
    return _usuario("vend1", rol="vendedor", tienda="Tienda Uno")


@pytest.fixture
def otro_vendedor(db):
    return _usuario("vend2", rol="vendedor", tienda="Tienda Dos")


@pytest.fixture
def comprador(db):
    return _usuario("comp1")


@pytest.fixture
def admin(db):
    u = _usuario("admin1")
    u.is_staff = u.is_superuser = True
    u.save()
    return u


@pytest.mark.django_db
def test_r35_una_tienda_por_propietario(vendedor):
    with pytest.raises(ConflictError):
        TiendaService.crear_con_propietario(usuario=vendedor, nombre="Segunda")


@pytest.mark.django_db
def test_anonimo_solo_ve_tiendas_activas(vendedor):
    Tienda.objects.create(nombre="Activa", slug="activa", estado=Tienda.Estado.ACTIVA)
    slugs = {t["slug"] for t in _cliente().get("/api-shop/tiendas/").json()["results"]}
    assert "activa" in slugs
    assert "tienda-uno" not in slugs  # borrador: invisible para anónimos


@pytest.mark.django_db
def test_vendedor_no_puede_autoactivarse(vendedor):
    c = _cliente(vendedor)
    c.patch("/api-shop/tiendas/tienda-uno/", {"estado": "activa"}, format="json")
    assert Tienda.objects.get(slug="tienda-uno").estado == Tienda.Estado.BORRADOR


@pytest.mark.django_db
def test_vendedor_no_puede_editar_tienda_ajena(vendedor, otro_vendedor):
    r = _cliente(vendedor).patch("/api-shop/tiendas/tienda-dos/", {"nombre": "Hack"}, format="json")
    assert r.status_code in (403, 404)
    assert Tienda.objects.get(slug="tienda-dos").nombre == "Tienda Dos"


@pytest.mark.django_db
def test_comprador_no_ve_borrador_ajena(comprador, vendedor):
    r = _cliente(comprador).get("/api-shop/tiendas/tienda-uno/")
    assert r.status_code == 404


@pytest.mark.django_db
def test_solo_admin_aprueba(vendedor, admin):
    url = "/api-shop/tiendas/tienda-uno/aprobar/"
    assert _cliente(vendedor).post(url).status_code == 403
    assert _cliente(admin).post(url).status_code == 200
    assert Tienda.objects.get(slug="tienda-uno").estado == Tienda.Estado.ACTIVA


@pytest.mark.django_db
def test_registro_no_permite_rol_admin():
    r = APIClient().post(
        "/api-shop/auth/registro/",
        {"username": "malo", "email": "m@test.local", "password": PWD, "rol": "admin"},
        format="json",
    )
    assert r.status_code == 400


@pytest.mark.django_db
def test_login_credenciales_invalidas_no_revelan_cuenta(comprador):
    r = APIClient().post("/api-shop/auth/login/", {"username": "comp1", "password": "mala"}, format="json")
    assert r.status_code == 401
    r2 = APIClient().post("/api-shop/auth/login/", {"username": "noexiste", "password": "mala"}, format="json")
    assert r2.status_code == 401
    assert r.json()["message"] == r2.json()["message"]


@pytest.mark.django_db
def test_login_entrega_token_y_roles(vendedor):
    r = APIClient().post("/api-shop/auth/login/", {"username": "vend1", "password": PWD}, format="json")
    data = r.json()["data"]
    assert data["access"]
    assert "vendedor" in data["usuario"]["roles"]
    assert data["usuario"]["tienda"]["estado"] == "borrador"
