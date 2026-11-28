from django.contrib.auth import authenticate
from rest_framework import exceptions as drf_exc, status
from rest_framework.throttling import ScopedRateThrottle
from cuentas.throttling import LoginPorIPThrottle, LoginPorUsuarioThrottle
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from core.exceptions import BusinessError
from core.response_builder import ResponseBuilder
from cuentas.serializers import LoginSerializer, RegistroSerializer
from cuentas.services import registrar, resumen_usuario


class _CuentasMixin:
    """Errores de negocio → ResponseBuilder, igual que el resto de la API."""

    def handle_exception(self, exc):
        if isinstance(exc, BusinessError):
            return ResponseBuilder.error(
                message=exc.message, code=exc.code, status_code=exc.status_code, errors=exc.errors or None
            )
        if isinstance(exc, drf_exc.ValidationError):
            return ResponseBuilder.error(
                message="Datos no válidos. Revisa los campos marcados.", code="VALIDACION",
                status_code=status.HTTP_400_BAD_REQUEST, errors=exc.detail,
            )
        return super().handle_exception(exc)


class RegistroView(_CuentasMixin, APIView):
    """Límite de altas por IP (contra creación masiva de cuentas)."""
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "registro"

    def post(self, request):
        ser = RegistroSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        usuario = registrar(**ser.validated_data)
        return ResponseBuilder.created("Cuenta creada", resumen_usuario(usuario))


class LoginView(_CuentasMixin, APIView):
    """Fuerza bruta: 10 intentos por minuto por cuenta, y 60 por IP."""
    permission_classes = [AllowAny]
    throttle_classes = [LoginPorIPThrottle, LoginPorUsuarioThrottle]

    def post(self, request):
        ser = LoginSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        usuario = authenticate(
            request, username=ser.validated_data["username"], password=ser.validated_data["password"]
        )
        if usuario is None or not usuario.is_active:
            # Mismo mensaje para usuario inexistente y contraseña mala: no revela cuentas.
            return ResponseBuilder.error(
                "Usuario o contraseña incorrectos", code="CREDENCIALES_INVALIDAS",
                status_code=status.HTTP_401_UNAUTHORIZED,
            )
        refresh = RefreshToken.for_user(usuario)
        return ResponseBuilder.success(
            "Sesión iniciada",
            {"access": str(refresh.access_token), "refresh": str(refresh), "usuario": resumen_usuario(usuario)},
        )


class MeView(_CuentasMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return ResponseBuilder.success("Cuenta", resumen_usuario(request.user))
