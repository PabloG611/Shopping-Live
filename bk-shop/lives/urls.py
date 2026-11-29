from django.urls import path

from lives.views import (
    FinalizarLiveView,
    IniciarLiveView,
    LiveTiendaView,
    LivesActivosView,
    ClaveTransmisionView,
    PresentarProductoView,
)

app_name = "lives"

urlpatterns = [
    path("lives/activos/", LivesActivosView.as_view(), name="activos"),
    path("tiendas/<slug:slug>/live/", LiveTiendaView.as_view(), name="estado"),
    path("tiendas/<slug:slug>/live/clave/", ClaveTransmisionView.as_view(), name="clave"),
    path("tiendas/<slug:slug>/live/iniciar/", IniciarLiveView.as_view(), name="iniciar"),
    path("tiendas/<slug:slug>/live/finalizar/", FinalizarLiveView.as_view(), name="finalizar"),
    path("tiendas/<slug:slug>/live/presentar/", PresentarProductoView.as_view(), name="presentar"),
]
