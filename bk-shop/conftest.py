import pytest
from django.core.cache import cache


@pytest.fixture(autouse=True)
def _limpiar_cache_entre_pruebas():
    """Los límites de intentos viven en caché: cada prueba empieza limpia."""
    cache.clear()
    yield
    cache.clear()
