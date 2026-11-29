"""Señalización WebRTC del video: solo el dueño ve la clave, y cada comprador recibe solo lo suyo."""
import pytest
from asgiref.sync import async_to_sync
from channels.testing import WebsocketCommunicator
from rest_framework.test import APIClient

from cuentas.services import registrar
from lives import services
from shopping_live.asgi import application
from tiendas.models import Tienda

PWD = "Clave-Segura-2026!"


@pytest.fixture
def vendedor(db):
    return registrar(username="vend_video", email="vv@test.local", password=PWD, rol="vendedor", nombre_tienda="Video")


@pytest.fixture
def live(vendedor):
    t = Tienda.objects.get(perfiles__usuario=vendedor)
    t.estado = Tienda.Estado.ACTIVA
    t.save(update_fields=["estado"])
    return services.iniciar(usuario=vendedor, tienda=t)


@pytest.mark.django_db
def test_clave_solo_para_el_propietario(vendedor, live):
    c = APIClient()
    c.force_authenticate(vendedor)
    r = c.get(f"/api-shop/tiendas/{live.tienda.slug}/live/clave/")
    assert r.status_code == 200
    assert r.json()["data"]["clave"] == live.clave_transmision
    otro = registrar(username="otro_video", email="ov@test.local", password=PWD, rol="comprador")
    c2 = APIClient()
    c2.force_authenticate(otro)
    assert c2.get(f"/api-shop/tiendas/{live.tienda.slug}/live/clave/").status_code == 403
    # la clave no aparece en la vista pública del live
    publico = APIClient().get(f"/api-shop/tiendas/{live.tienda.slug}/live/").json()["data"]
    assert live.clave_transmision not in str(publico)


@pytest.mark.django_db(transaction=True)
def test_senal_solo_llega_al_comprador_indicado(live):
    slug = live.tienda.slug
    clave = live.clave_transmision

    async def escenario():
        emisor = WebsocketCommunicator(application, f"/ws/transmision/{clave}/")
        assert (await emisor.connect())[0]

        visor1 = WebsocketCommunicator(application, f"/ws/tiendas/{slug}/video/")
        assert (await visor1.connect())[0]
        id1 = (await visor1.receive_json_from(timeout=5))["datos"]["id"]

        visor2 = WebsocketCommunicator(application, f"/ws/tiendas/{slug}/video/")
        assert (await visor2.connect())[0]
        id2 = (await visor2.receive_json_from(timeout=5))["datos"]["id"]

        # el comprador 1 pide unirse: el vendedor lo recibe con el origen real (no falsificable)
        await visor1.send_json_to({"datos": {"tipo": "unirse"}})
        pedido = await emisor.receive_json_from(timeout=5)

        # el vendedor le responde solo al comprador 1
        await emisor.send_json_to({"destino": id1, "datos": {"tipo": "oferta", "sdp": "v=0 oferta"}})
        oferta = await visor1.receive_json_from(timeout=5)
        otro_recibe = await visor2.receive_nothing(timeout=0.3)

        for c in (emisor, visor1, visor2):
            await c.disconnect()
        return id1, id2, pedido, oferta, otro_recibe

    id1, id2, pedido, oferta, otro_recibe = async_to_sync(escenario)()
    assert pedido == {"origen": id1, "datos": {"tipo": "unirse"}}
    assert oferta == {"origen": "vendedor", "datos": {"tipo": "oferta", "sdp": "v=0 oferta"}}
    assert otro_recibe is True  # el comprador 2 no recibió nada
    assert id1 != id2


@pytest.mark.django_db(transaction=True)
def test_comprador_no_puede_enviar_tipos_del_vendedor_ni_falsear_origen(live):
    slug = live.tienda.slug
    clave = live.clave_transmision

    async def escenario():
        emisor = WebsocketCommunicator(application, f"/ws/transmision/{clave}/")
        assert (await emisor.connect())[0]
        visor = WebsocketCommunicator(application, f"/ws/tiendas/{slug}/video/")
        assert (await visor.connect())[0]
        await visor.receive_json_from(timeout=5)

        # un comprador intenta mandar una oferta y un origen falso
        await visor.send_json_to({"origen": "vendedor", "datos": {"tipo": "oferta", "sdp": "x"}})
        nada = await emisor.receive_nothing(timeout=0.3)
        # y un mensaje válido sí llega, con el origen puesto por el servidor
        await visor.send_json_to({"origen": "vendedor", "datos": {"tipo": "respuesta", "sdp": "y"}})
        valido = await emisor.receive_json_from(timeout=5)
        await emisor.disconnect()
        await visor.disconnect()
        return nada, valido

    nada, valido = async_to_sync(escenario)()
    assert nada is True
    assert valido["origen"] != "vendedor"
    assert valido["datos"] == {"tipo": "respuesta", "sdp": "y"}


@pytest.mark.django_db(transaction=True)
def test_al_terminar_el_vendedor_avisa_a_los_compradores(live):
    slug = live.tienda.slug
    clave = live.clave_transmision

    async def escenario():
        emisor = WebsocketCommunicator(application, f"/ws/transmision/{clave}/")
        assert (await emisor.connect())[0]
        visor = WebsocketCommunicator(application, f"/ws/tiendas/{slug}/video/")
        assert (await visor.connect())[0]
        await visor.receive_json_from(timeout=5)
        await emisor.disconnect()
        aviso = await visor.receive_json_from(timeout=5)
        await visor.disconnect()
        return aviso

    aviso = async_to_sync(escenario)()
    assert aviso == {"origen": "vendedor", "datos": {"tipo": "fin"}}


@pytest.mark.django_db(transaction=True)
def test_clave_incorrecta_no_transmite():
    async def escenario():
        c = WebsocketCommunicator(application, "/ws/transmision/clave-falsa/")
        return await c.connect()

    conectado, codigo = async_to_sync(escenario)()
    assert conectado is False
