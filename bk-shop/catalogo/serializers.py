from rest_framework import serializers

from catalogo.models import Producto, Variante
from catalogo.services import disponibles


class VarianteSerializer(serializers.ModelSerializer):
    disponibles = serializers.SerializerMethodField()

    class Meta:
        model = Variante
        fields = ["id", "talla", "stock_total", "vendidas", "disponibles"]
        read_only_fields = ["id", "vendidas", "disponibles"]

    def get_disponibles(self, obj: Variante) -> int:
        return disponibles(obj)


class ProductoSerializer(serializers.ModelSerializer):
    variantes = VarianteSerializer(many=True)

    class Meta:
        model = Producto
        fields = ["id", "nombre", "descripcion", "precio", "precio_antes", "activo", "variantes", "creado_en"]
        read_only_fields = ["id", "creado_en"]

    def validate_variantes(self, value):
        tallas = [v["talla"] for v in value]
        if len(tallas) != len(set(tallas)):
            raise serializers.ValidationError("No puede haber dos tallas iguales.")
        return value
