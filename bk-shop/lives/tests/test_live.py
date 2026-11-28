"""
Pruebas del live: reglas de negocio, restricción de BD, REST y tiempo real (WebSocket).
"""
import pytest
from asgiref.sync import async_to_sync
from channels.db import database_sync_to_async
from channels.testing import WebsocketCommunicator
from django.db import IntegrityError, transaction
from rest_framework.test import APIClient

from catalogo.models import Producto, Variante
from cuentas.services import registrar
from lives import services
from lives.models import Live
from shopping_live.asgi import application
from tiendas.models import Tienda

PWD = "Clave-Segura-2026!"


def _user(username, rol="comprador", tienda=None):
    return registrar(username=username, email=f"{username}@test.local", password=PWD, rol=rol,
                     nombre_tienda=tienda or "")


@pytest.fixture
def vendedor(db):
    return _user("vend_live", rol="vendedor", tienda="Tienda Live")


@pytest.fixture
def tienda(vendedor):
    t = Tienda.objects.get(perfiles__usuario=vendedor)
    t.estado = Tienda.Estado.ACTIVA
    t.save(update_fields=["estado"])
    return t


@pytest.fixture
def producto(tienda):
    p = Producto.objects.create(tienda=tienda, nombre="Camiseta", precio=64000)
    Variante.objects.create(producto=p, talla="M", stock_total=5)
    return p


# ---------- Reglas ----------

@pytest.mark.django_db
def test_propietario_inicia_live(vendedor, tienda):
    live = services.iniciar(usuario=vendedor, tienda=tienda)
    assert live.estado == Live.Estado.EN_VIVO


@pytest.mark.django_db
def test_comprador_no_puede_iniciar_live(tienda):
    with pytest.raises(Exception) as exc:
        services.iniciar(usuario=_user("intruso_live"), tienda=tienda)
    assert "propietario" in str(exc.value).lower()


@pytest.mark.django_db
def test_tienda_no_aprobada_no_transmite(vendedor):
    t = Tienda.objects.get(perfiles__usuario=vendedor)  # borrador
    with pytest.raises(Exception) as exc:
        services.iniciar(usuario=vendedor, tienda=t)
    assert getattr(exc.value, "code", "") == "TIENDA_NO_APROBADA"


@pytest.mark.django_db
def test_un_solo_live_activo_por_tienda(vendedor, tienda):
    services.iniciar(usuario=vendedor, tienda=tienda)
    with pytest.raises(Exception) as exc:
        services.iniciar(usuario=vendedor, tienda=tienda)
    assert getattr(exc.value, "code", "") == "LIVE_YA_ACTIVO"


@pytest.mark.django_db
def test_restriccion_de_bd_impide_dos_lives_activos(tienda):
    Live.objects.create(tienda=tienda)
    with pytest.raises(IntegrityError), transaction.atomic():
        Live.objects.create(tienda=tienda)


@pytest.mark.django_db
def test_presentar_solo_productos_propios(vendedor, tienda, producto):
    services.iniciar(usuario=vendedor, tienda=tienda)
    otra = Tienda.objects.create(nombre="Ajena", slug="ajena", estado=Tienda.Estado.ACTIVA)
    ajeno = Producto.objects.create(tienda=otra, nombre="Ajeno", precio=1)
    with pytest.raises(Exception) as exc:
        services.presentar(usuario=vendedor, tienda=tienda, producto_id=ajeno.id)
    assert getattr(exc.value, "status_code", 0) == 404
    live = services.presentar(usuario=vendedor, tienda=tienda, producto_id=producto.id)
    assert live.producto_en_vista_id == producto.id


@pytest.mark.django_db
def test_presentar_sin_live_falla(vendedor, tienda, producto):
    with pytest.raises(Exception) as exc:
        services.presentar(usuario=vendedor, tienda=tienda, producto_id=producto.id)
    assert getattr(exc.value, "code", "") == "SIN_LIVE"


@pytest.mark.django_db
def test_finalizar_saca_la_tienda_de_los_activos(vendedor, tienda):
    services.iniciar(usuario=vendedor, tienda=tienda)
    assert services.activos_publicos().count() == 1
    services.finalizar(usuario=vendedor, tienda=tienda)
    assert services.activos_publicos().count() == 0


# ---------- REST ----------

@pytest.mark.django_db
def test_api_ciclo_completo_del_live(vendedor, tienda, producto):
    c = APIClient()
    c.force_authenticate(vendedor)
    assert c.post(f"/api-shop/tiendas/{tienda.slug}/live/iniciar/").status_code == 201
    r = c.post(f"/api-shop/tiendas/{tienda.slug}/live/presentar/", {"producto_id": producto.id}, format="json")
    assert r.status_code == 200
    estado = APIClient().get(f"/api-shop/tiendas/{tienda.slug}/live/").json()["data"]
    assert estado["activo"] is True and estado["producto_en_vista"] == producto.id
    assert APIClient().get("/api-shop/lives/activos/").json()["data"][0]["tienda"]["slug"] == tienda.slug
    fin = c.post(f"/api-shop/tiendas/{tienda.slug}/live/finalizar/")
    assert fin.status_code == 200
    assert fin.json()["data"]["activo"] is False  # la respuesta de finalizar también debe ser verdadera
    assert APIClient().get(f"/api-shop/tiendas/{tienda.slug}/live/").json()["data"]["activo"] is False


@pytest.mark.django_db
def test_api_live_sin_login_da_401(tienda):
    r = APIClient().post(f"/api-shop/tiendas/{tienda.slug}/live/iniciar/")
    assert r.status_code == 401


# ---------- Tiempo real (WebSocket) ----------

def _apartar_http(usuario, variante_id):
    c = APIClient()
    c.force_authenticate(usuario)
    return c.post(f"/api-shop/variantes/{variante_id}/apartar/").status_code


@pytest.mark.django_db(transaction=True)
def test_ws_avisa_cambio_de_stock_sin_datos_personales(vendedor, tienda, producto):
    services.iniciar(usuario=vendedor, tienda=tienda)
    variante = producto.variantes.first()
    comprador = _user("comprador_ws")

    async def escenario():
        comm = WebsocketCommunicator(application, f"/ws/tiendas/{tienda.slug}/live/")
        conectado, _ = await comm.connect()
        assert conectado
        codigo = await database_sync_to_async(_apartar_http)(comprador, variante.id)
        assert codigo == 201
        mensaje = await comm.receive_json_from(timeout=5)
        await comm.disconnect()
        return mensaje

    mensaje = async_to_sync(escenario)()
    assert mensaje["tipo"] == "stock"
    assert mensaje["variante_id"] == variante.id
    # Privacidad: el evento no revela quién aparta.
    assert "comprador_ws" not in str(mensaje)
    assert set(mensaje.keys()) <= {"tipo", "variante_id", "evento"}


@pytest.mark.django_db(transaction=True)
def test_ws_tienda_inexistente_se_cierra(db):
    async def escenario():
        comm = WebsocketCommunicator(application, "/ws/tiendas/no-existe/live/")
        conectado, codigo = await comm.connect()
        return conectado, codigo

    conectado, codigo = async_to_sync(escenario)()
    assert conectado is False
    assert codigo == 4404
