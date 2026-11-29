from django.urls import path

from lives.consumers import LiveConsumer
from lives.video import TransmisionConsumer, VisorConsumer

websocket_urlpatterns = [
    path("ws/tiendas/<slug:slug>/live/", LiveConsumer.as_asgi()),
    path("ws/transmision/<str:clave>/", TransmisionConsumer.as_asgi()),
    path("ws/tiendas/<slug:slug>/video/", VisorConsumer.as_asgi()),
]
