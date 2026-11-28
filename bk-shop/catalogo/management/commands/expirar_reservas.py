"""Libera reservas vencidas (R2.6). Programar cada minuto (cron / Celery beat)."""
from django.core.management.base import BaseCommand

from catalogo.services import expirar_vencidas


class Command(BaseCommand):
    help = "Marca como expiradas las reservas sin pago dentro de la ventana."

    def handle(self, *args, **opts):
        n = expirar_vencidas()
        self.stdout.write(f"Reservas expiradas: {n}")
