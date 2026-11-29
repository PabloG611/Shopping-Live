"""
Live: la transmisión de una tienda. Reglas:
- R3.3: una tienda tiene UN live activo a la vez (restricción en la BD).
- Solo se compra dentro de un live activo (regla de producto del live).
- `producto_en_vista` es lo que la tienda está presentando ahora mismo.
"""
from django.db import models
from django.db.models import Q

from catalogo.models import Producto
from tiendas.models import Tienda


class Live(models.Model):
    class Estado(models.TextChoices):
        EN_VIVO = "en_vivo", "En vivo"
        FINALIZADO = "finalizado", "Finalizado"

    tienda = models.ForeignKey(Tienda, on_delete=models.CASCADE, related_name="lives")
    estado = models.CharField(max_length=12, choices=Estado.choices, default=Estado.EN_VIVO)
    producto_en_vista = models.ForeignKey(
        Producto, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    # Secreto del vendedor para enviar el video desde su navegador. Nunca se muestra a compradores.
    clave_transmision = models.CharField(max_length=64, blank=True, default="")
    iniciado_en = models.DateTimeField(auto_now_add=True)
    finalizado_en = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "live"
        ordering = ["-iniciado_en"]
        constraints = [
            models.UniqueConstraint(
                fields=["tienda"],
                condition=Q(estado="en_vivo"),
                name="un_live_activo_por_tienda",
            ),
        ]

    def __str__(self) -> str:
        return f"Live {self.tienda} ({self.estado})"
