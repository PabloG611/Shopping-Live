"""
Catálogo y stock de Shopping Live.

- Producto pertenece a una Tienda (aislamiento multitienda).
- Variante = talla con su propio stock (R2.1).
- Reserva = una unidad apartada por un comprador durante una ventana (R2.3).

Invariante clave (R2.8): vendidas + reservas activas vigentes <= stock_total.
Se garantiza en services.py con bloqueo de fila (select_for_update).
"""
from django.conf import settings
from django.db import models
from django.db.models import Q

from tiendas.models import Tienda


class Producto(models.Model):
    tienda = models.ForeignKey(Tienda, on_delete=models.CASCADE, related_name="productos")
    nombre = models.CharField(max_length=150)
    descripcion = models.TextField(blank=True)
    precio = models.DecimalField(max_digits=12, decimal_places=2)
    precio_antes = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    activo = models.BooleanField(default=True)
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "producto"
        ordering = ["-creado_en"]

    def __str__(self) -> str:
        return f"{self.nombre} ({self.tienda})"


class Variante(models.Model):
    producto = models.ForeignKey(Producto, on_delete=models.CASCADE, related_name="variantes")
    talla = models.CharField(max_length=10)
    stock_total = models.PositiveIntegerField(default=0)
    vendidas = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = "variante"
        constraints = [
            models.UniqueConstraint(fields=["producto", "talla"], name="unica_talla_por_producto"),
            models.CheckConstraint(
                condition=Q(vendidas__lte=models.F("stock_total")),
                name="vendidas_no_supera_stock",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.producto.nombre} · {self.talla}"


class Reserva(models.Model):
    class Estado(models.TextChoices):
        ACTIVA = "activa", "Activa"
        PAGADA = "pagada", "Pagada"
        EXPIRADA = "expirada", "Expirada"
        CANCELADA = "cancelada", "Cancelada"

    variante = models.ForeignKey(Variante, on_delete=models.CASCADE, related_name="reservas")
    usuario = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="reservas")
    estado = models.CharField(max_length=12, choices=Estado.choices, default=Estado.ACTIVA)
    expira_en = models.DateTimeField()
    creada_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "reserva"
        ordering = ["-creada_en"]
        indexes = [models.Index(fields=["estado", "expira_en"], name="reserva_vigencia_idx")]

    def __str__(self) -> str:
        return f"Reserva {self.pk} · {self.variante} · {self.estado}"
