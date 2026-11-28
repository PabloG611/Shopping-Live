"""
Pruebas de stock y reservas (R2.3, R2.5, R2.6, R2.8, R3.1).
La prueba de concurrencia corre contra PostgreSQL real con hilos de verdad.
"""
import threading
from datetime import timedelta

import pytest
from django.db import connection
from django.utils import timezone
from rest_framework.test import APIClient

from catalogo import services
from catalogo.models import Producto, Reserva, Variante
from core.exceptions import ConflictError
from cuentas.services import registrar
from tiendas.models import Tienda

PWD = "Clave-Segura-2026!"


def _user(username, rol="comprador", tienda=None):
    return registrar(username=username, email=f"{username}@test.local", password=PWD, rol=rol,
                     nombre_tienda=tienda or "")


def _tienda_activa(usuario_vendedor):
    """Tienda aprobada y EN VIVO: la compra solo ocurre dentro de un live activo."""
    from lives.models import Live

    t = Tienda.objects.get(perfiles__usuario=usuario_vendedor)
    t.estado = Tienda.Estado.ACTIVA
    t.save(update_fields=["estado"])
    Live.objects.create(tienda=t)
    return t


def _prenda(tienda, stock=1, talla="M"):
    p = Producto.objects.create(tienda=tienda, nombre="Camiseta", precio=64000)
    return Variante.objects.create(producto=p, talla=talla, stock_total=stock)


@pytest.fixture
def vendedor(db):
    return _user("vend", rol="vendedor", tienda="Tienda Stock")


@pytest.fixture
def tienda_activa(db, vendedor):
    return _tienda_activa(vendedor)


@pytest.mark.django_db
def test_apartar_reduce_disponibles(vendedor, tienda_activa):
    v = _prenda(tienda_activa, stock=2)
    services.apartar(usuario=_user("c1"), variante_id=v.id)
    assert services.disponibles(v) == 1


@pytest.mark.django_db
def test_no_sobreventa_con_stock_uno(vendedor, tienda_activa):
    v = _prenda(tienda_activa, stock=1)
    services.apartar(usuario=_user("c1"), variante_id=v.id)
    with pytest.raises(ConflictError) as exc:
        services.apartar(usuario=_user("c2"), variante_id=v.id)
    assert exc.value.code == "SIN_STOCK"


@pytest.mark.django_db(transaction=True)
def test_concurrencia_una_sola_unidad_gana(vendedor, tienda_activa):
    """8 compradores a la vez por la última unidad: exactamente 1 reserva."""
    v = _prenda(tienda_activa, stock=1)
    compradores = [_user(f"par{i}") for i in range(8)]
    barrera = threading.Barrier(len(compradores))
    resultados = []
    lock = threading.Lock()

    def intentar(u):
        try:
            barrera.wait()
            services.apartar(usuario=u, variante_id=v.id)
            ok = True
        except ConflictError:
            ok = False
        finally:
            connection.close()
        with lock:
            resultados.append(ok)

    hilos = [threading.Thread(target=intentar, args=(u,)) for u in compradores]
    for h in hilos:
        h.start()
    for h in hilos:
        h.join()

    assert resultados.count(True) == 1
    assert Reserva.objects.filter(variante=v, estado=Reserva.Estado.ACTIVA).count() == 1


@pytest.mark.django_db
def test_reserva_vencida_libera_la_unidad(vendedor, tienda_activa):
    v = _prenda(tienda_activa, stock=1)
    r = services.apartar(usuario=_user("c1"), variante_id=v.id)
    Reserva.objects.filter(pk=r.pk).update(expira_en=timezone.now() - timedelta(seconds=1))
    assert services.expirar_vencidas() == 1
    assert services.disponibles(v) == 1
    services.apartar(usuario=_user("c2"), variante_id=v.id)  # ya se puede


@pytest.mark.django_db
def test_pagar_convierte_reserva_en_venta(vendedor, tienda_activa):
    v = _prenda(tienda_activa, stock=2)
    r = services.apartar(usuario=_user("c1"), variante_id=v.id)
    services.confirmar_pago(r.id)
    v.refresh_from_db()
    assert v.vendidas == 1
    assert services.disponibles(v) == 1


@pytest.mark.django_db
def test_no_se_paga_reserva_expirada(vendedor, tienda_activa):
    v = _prenda(tienda_activa, stock=1)
    r = services.apartar(usuario=_user("c1"), variante_id=v.id)
    Reserva.objects.filter(pk=r.pk).update(expira_en=timezone.now() - timedelta(seconds=1))
    with pytest.raises(ConflictError) as exc:
        services.confirmar_pago(r.id)
    assert exc.value.code == "RESERVA_EXPIRADA"
    v.refresh_from_db()
    assert v.vendidas == 0


@pytest.mark.django_db
def test_tienda_borrador_no_vende(vendedor):
    v = _prenda(Tienda.objects.get(perfiles__usuario=vendedor), stock=1)  # sigue en borrador
    with pytest.raises(ConflictError) as exc:
        services.apartar(usuario=_user("c1"), variante_id=v.id)
    assert exc.value.code == "NO_DISPONIBLE"


@pytest.mark.django_db
def test_solo_propietario_publica_productos(vendedor, tienda_activa):
    intruso = _user("intruso")
    datos = {"nombre": "Pantalón", "precio": "99000.00"}
    with pytest.raises(Exception):
        services.crear_producto(usuario=intruso, tienda=tienda_activa, datos=datos,
                                variantes=[{"talla": "S", "stock_total": 3}])


@pytest.mark.django_db
def test_api_apartar_y_pagar_por_rol(vendedor, tienda_activa):
    v = _prenda(tienda_activa, stock=1)
    comprador = _user("c_api")
    admin = _user("admin_api")
    admin.is_staff = admin.is_superuser = True
    admin.save()

    c = APIClient()
    c.force_authenticate(comprador)
    r = c.post(f"/api-shop/variantes/{v.id}/apartar/")
    assert r.status_code == 201
    reserva_id = r.json()["data"]["reserva_id"]

    assert c.post(f"/api-shop/reservas/{reserva_id}/confirmar-pago/").status_code == 403
    a = APIClient()
    a.force_authenticate(admin)
    assert a.post(f"/api-shop/reservas/{reserva_id}/confirmar-pago/").status_code == 200


@pytest.mark.django_db
def test_api_productos_publicos_solo_de_tiendas_activas(vendedor, tienda_activa):
    _prenda(tienda_activa, stock=3)
    r = APIClient().get(f"/api-shop/tiendas/{tienda_activa.slug}/productos/")
    assert r.status_code == 200
    assert r.json()["data"][0]["variantes"][0]["disponibles"] == 3


@pytest.mark.django_db
def test_sin_live_no_se_puede_apartar(vendedor, tienda_activa):
    """Regla del live: fuera de transmisión no hay compra."""
    from lives.models import Live

    v = _prenda(tienda_activa, stock=2)
    Live.objects.filter(tienda=tienda_activa).update(estado=Live.Estado.FINALIZADO)
    with pytest.raises(ConflictError) as exc:
        services.apartar(usuario=_user("c_sin_live"), variante_id=v.id)
    assert exc.value.code == "SIN_LIVE"
    assert services.disponibles(v) == 2
