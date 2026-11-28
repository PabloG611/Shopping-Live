# bk-shop — Shopping Live

Backend de Shopping Live: cuentas por rol (comprador, vendedor, admin), tiendas con aprobación
de la plataforma, y el núcleo de stock, órdenes y pagos que se irá construyendo.

## Requisitos
- Python 3.13
- PostgreSQL (desarrollo local en el puerto que indique `DATABASE_PORT`)
- Redis (cache y canales de tiempo real)

## Puesta en marcha (desarrollo)
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env          # ajustar valores locales; .env NO se versiona
python manage.py migrate
python manage.py seed_demo      # usuarios de prueba (solo desarrollo)
python manage.py runserver 127.0.0.1:8000
```

## API
- `POST /api-shop/auth/registro/` — crear cuenta (`comprador` o `vendedor`).
- `POST /api-shop/auth/login/` — devuelve token de acceso y datos de la cuenta.
- `GET  /api-shop/auth/me/` — cuenta actual.
- `GET  /api-shop/tiendas/` — tiendas activas (o las propias/todas, según el rol).
- `POST /api-shop/tiendas/<slug>/aprobar/` — solo admin.

## Pruebas
```powershell
pytest
```
