"""
Límites de intentos. Dos ejes:
- Por CUENTA (usuario): frena la fuerza bruta contra una contraseña concreta.
- Por IP: frena ataques masivos, pero generoso, porque mucha gente comparte IP
  (redes de estadio, operadores móviles con NAT). Un límite por IP muy bajo
  bloquearía a usuarios legítimos entre sí.
"""
from rest_framework.throttling import AnonRateThrottle, SimpleRateThrottle


class LoginPorIPThrottle(AnonRateThrottle):
    scope = "login_ip"


class LoginPorUsuarioThrottle(SimpleRateThrottle):
    scope = "login_usuario"

    def get_cache_key(self, request, view):
        usuario = str(request.data.get("username", "")).strip().lower()[:150]
        if not usuario:
            return None  # sin usuario no hay cuenta que proteger; lo cubre el límite por IP
        return self.cache_format % {"scope": self.scope, "ident": usuario}
