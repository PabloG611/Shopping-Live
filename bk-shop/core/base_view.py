"""
APIView base: traduce BusinessError y errores de validación de DRF a la
respuesta estándar de ResponseBuilder ({status, message, code, errors}).
"""
from rest_framework import exceptions, status
from rest_framework.views import APIView

from core.exceptions import BusinessError
from core.response_builder import ResponseBuilder


class BaseAPIView(APIView):
    def handle_exception(self, exc):
        if isinstance(exc, BusinessError):
            return ResponseBuilder.error(
                message=exc.message, code=exc.code, status_code=exc.status_code, errors=exc.errors or None
            )
        if isinstance(exc, exceptions.ValidationError):
            return ResponseBuilder.error(
                message="Datos no válidos. Revisa los campos marcados.",
                code="VALIDACION",
                status_code=status.HTTP_400_BAD_REQUEST,
                errors=exc.detail,
            )
        return super().handle_exception(exc)
