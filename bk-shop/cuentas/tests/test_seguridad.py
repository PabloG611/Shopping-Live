"""SL: límites anti fuerza bruta en login y altas masivas en registro."""
import pytest
from rest_framework.test import APIClient

from cuentas.services import registrar

PWD = "Clave-Segura-2026!"


@pytest.fixture
def cuenta(db):
    return registrar(username="victima", email="v@test.local", password=PWD, rol="comprador")


@pytest.mark.django_db
def test_login_se_bloquea_tras_10_intentos(cuenta):
    c = APIClient()
    codigos = [
        c.post("/api-shop/auth/login/", {"username": "victima", "password": "mala"}, format="json").status_code
        for _ in range(11)
    ]
    assert codigos[:10] == [401] * 10
    assert codigos[10] == 429  # el undécimo intento ya no se procesa


@pytest.mark.django_db
def test_login_correcto_tambien_respeta_el_limite(cuenta):
    """Tras 10 fallos, la cuenta queda bloqueada aunque la contraseña sea la correcta."""
    c = APIClient()
    for _ in range(10):
        c.post("/api-shop/auth/login/", {"username": "victima", "password": "mala"}, format="json")
    r = c.post("/api-shop/auth/login/", {"username": "victima", "password": PWD}, format="json")
    assert r.status_code == 429


@pytest.mark.django_db
def test_registro_limitado_a_20_por_hora():
    c = APIClient()
    codigos = []
    for i in range(21):
        codigos.append(
            c.post(
                "/api-shop/auth/registro/",
                {"username": f"nuevo{i}", "email": f"n{i}@test.local", "password": PWD, "rol": "comprador"},
                format="json",
            ).status_code
        )
    assert codigos[:20] == [201] * 20
    assert codigos[20] == 429


@pytest.mark.django_db
def test_limite_por_cuenta_no_bloquea_a_otros_usuarios_de_la_misma_ip(cuenta):
    """Dos personas en la misma red: el bloqueo de una cuenta no afecta a la otra."""
    registrar(username="otra_persona", email="o@test.local", password=PWD, rol="comprador")
    c = APIClient()
    for _ in range(10):
        c.post("/api-shop/auth/login/", {"username": "victima", "password": "mala"}, format="json")
    assert c.post("/api-shop/auth/login/", {"username": "victima", "password": PWD}, format="json").status_code == 429
    r = c.post("/api-shop/auth/login/", {"username": "otra_persona", "password": PWD}, format="json")
    assert r.status_code == 200
