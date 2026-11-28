# Imagen "edge": construye la web de compradores y la sirve con nginx,
# que además reenvía /api-shop y /ws a la API. Se construye desde la raíz del repo.

# --- 1) Build de la web ---
FROM node:22-alpine AS build
WORKDIR /src

# La librería (packages/ui-web) se compila como fuente dentro de shop-web,
# pero trae sus propias dependencias: hay que instalarlas también.
COPY packages/ ./packages/
RUN cd packages/ui-web && npm ci

COPY shop-web/ ./shop-web/
RUN cd shop-web && npm ci && npm run build

# --- 2) Servidor ---
FROM nginx:1.27-alpine
COPY --from=build /src/shop-web/dist /usr/share/nginx/html
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
