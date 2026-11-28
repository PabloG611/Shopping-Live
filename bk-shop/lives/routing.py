from django.urls import path

from lives.consumers import LiveConsumer

websocket_urlpatterns = [
    path("ws/tiendas/<slug:slug>/live/", LiveConsumer.as_asgi()),
]
