from django.urls import path

from catalogo.views import ApartarVarianteView, ConfirmarPagoView, MisReservasView, ProductosTiendaView

app_name = "catalogo"

urlpatterns = [
    path("tiendas/<slug:slug>/productos/", ProductosTiendaView.as_view(), name="productos_tienda"),
    path("variantes/<int:variante_id>/apartar/", ApartarVarianteView.as_view(), name="apartar"),
    path("reservas/mias/", MisReservasView.as_view(), name="mis_reservas"),
    path("reservas/<int:reserva_id>/confirmar-pago/", ConfirmarPagoView.as_view(), name="confirmar_pago"),
]
