# Generada a mano (makemigrations requiere PostgreSQL activo en este entorno).
# R3.5 [FIRME]: una tienda por persona; restricción de BD sobre propietarios.

from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("tiendas", "0001_initial"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddConstraint(
            model_name="perfiltienda",
            constraint=models.UniqueConstraint(
                condition=models.Q(("rol", "propietario")),
                fields=("usuario",),
                name="unica_tienda_por_propietario",
            ),
        ),
    ]
