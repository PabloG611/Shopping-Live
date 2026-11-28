# Imagen de la API (bk-shop). Se construye desde la raíz del repo.
FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

COPY bk-shop/requirements.txt ./requirements.txt
RUN pip install -r requirements.txt

COPY bk-shop/ ./

# Usuario sin privilegios: la API no corre como root.
RUN useradd --create-home --uid 1000 app && chown -R app /app
USER app

EXPOSE 8000

# ASGI: HTTP y WebSocket (tiempo real del live).
CMD ["daphne", "-b", "0.0.0.0", "-p", "8000", "shopping_live.asgi:application"]
