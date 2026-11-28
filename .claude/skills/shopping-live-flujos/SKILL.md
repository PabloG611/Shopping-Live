---
name: shopping-live-flujos
description: Flujos de negocio y máquinas de estado de Shopping Live (tiendas, lives, stock y reservas, órdenes, pagos, envíos, anti-fraude). Úsala al diseñar o implementar cualquier lógica de negocio en bk-shop, al escribir services, o cuando haya duda sobre cómo debe comportarse el sistema.
---

# Flujos de negocio — Shopping Live

Fuente de verdad: `bitacora/reglas.md` (v2.1). Esta skill resume los flujos y dice dónde vive cada
regla en código. Si una regla no está en `reglas.md`, no la inventes: pregunta o márcala [POR DEFINIR].

## 1. Actores

- **Comprador** → app móvil (`ft-shop-app`, aún vacía). Requiere cuenta siempre (R5.1). Sin compra como invitado.
- **Tienda** → panel web (`ft-shop-web`). Hoy la web es la app de almacén UNP; no hay pantallas de tienda todavía.
- **Plataforma** → aprueba tiendas (R3.1), cobra comisión (R4.2 pendiente), opera infraestructura.

## 2. Máquina de estados: Tienda

```
borrador ──(verificación + aprobación de la plataforma)──▶ activa ──▶ suspendida
   ▲                                                          │
   └────────────────────(reactivación tras revisión)──────────┘
```

- Solo la **plataforma** hace la transición a `activa` (R3.1). Nunca el propietario por PATCH.
- Suspensión por reportes (R8.3).
- Código: `tiendas/models/tienda.py` (`Tienda.Estado`), `tiendas/services/tienda_service.py` (`activar`).
- **Pendiente de implementar:** la transición `activa` debe exigir verificación (R8.1), no solo un
  método `activar()` que cualquiera llame.

## 3. Regla de unicidad de tienda (conflicto a resolver)

- R3.5 dice: **una tienda por persona**.
- `PerfilTienda` permite que un usuario tenga varias tiendas, y no hay restricción `unique` sobre el
  propietario. Hay que decidir: o se agrega la restricción, o se corrige la regla.
- **Resuelto (2026-11-28):** el equipo confirmó una tienda por persona. Aplicado con restricción única
  `unica_tienda_por_propietario` (migración `0002`) y validación previa en `TiendaService.crear_con_propietario`.
  Un usuario puede seguir siendo colaborador de otras tiendas; solo no puede ser propietario de dos.

## 4. Stock y reservas (núcleo del producto)

Reglas: R2.1–R2.10.

1. El stock vive **por variante** (talla + color), no por producto.
2. Apartar = **reservar** por ventana configurable por la tienda (R2.3). La ventana se puede extender
   durante el live (R2.4).
3. Mientras hay reserva, el stock disponible baja para todos, al instante (R2.5). Eso va por WebSocket.
4. Sin pago dentro de la ventana → la reserva **expira** y el stock vuelve (R2.6).
5. Varias variantes en una sola orden; la ventana aplica al conjunto (R2.7).
6. **Nunca sobreventa** (R2.8). Implementación obligatoria:
   - decremento atómico: `UPDATE ... SET disponible = disponible - n WHERE id = X AND disponible >= n`
     (o `select_for_update()` dentro de `transaction.atomic()`), y verificar filas afectadas;
   - la reserva y el decremento van en la **misma transacción**;
   - la expiración es una tarea Celery programada, y además el decremento se revalida al pagar
     (la tarea puede llegar tarde).
7. La tienda puede **subir** stock en vivo (R2.9), pero nunca bajar por debajo de lo ya reservado/vendido.
8. Límite por comprador (R2.10): validar al apartar; si excede, el mensaje manda a contactar a la tienda.

Estados de reserva: `activa` → `pagada` | `expirada` | `cancelada`. Una reserva no pasa de `pagada`
a otro estado.

## 5. Orden y pago

- Orden agrupa varias reservas (R2.7). Pago **directo a la tienda**, sin split (R4.3).
- Pasarela agregadora (PSE principal, R4.1) detrás de una **interfaz adaptadora**: `pagos/adapters/`.
- Cada pago tiene referencia única (R4.4). Estado conciliado por webhook **verificado**, nunca manual.
- Estados de pago: `pendiente` → `confirmado` | `fallido`. El confirmado dispara la orden.

## 6. Envío

- La tienda gestiona su transportadora (R6.1). Sube la **guía**; se notifica al comprador.
- El costo de envío ya está dentro del precio (R6.2). No existe línea de envío en la orden.

## 7. Live

- Una tienda = un live activo a la vez en v1 (R3.3).
- El video lo sirve un proveedor externo (Mux / Cloudflare Stream / LiveKit, sin decidir). El backend
  solo guarda la referencia y sincroniza stock (`arquitectura.md` §2).

## 8. Anti-fraude (transversal)

- Verificación de identidad y de cuenta bancaria antes de `activa` (R8.1).
- Reportes de compradores, con suspensión automática por umbral (R8.3). El umbral está [POR DEFINIR].
- Auditoría de venta completa (R8.4).
- Términos que dejan a la tienda como responsable de venta y despacho (R8.2).

## 9. Qué no hacer

- No implementar compra de invitado, split de pagos ni logística propia en v1 (sección 9 de `reglas.md`).
- No dejar que el frontend decida precios, stock o estado: todo se calcula en el backend.

## 10. Dónde vive cada cosa (estado actual)

| Dominio | Estado en código |
|---|---|
| Tienda + perfil | Implementado (`tiendas/`), sin permisos por objeto |
| Catálogo y variantes | Pendiente (`catalogo`) |
| Stock y reservas | Pendiente (`catalogo` + `ordenes`) |
| Órdenes | Pendiente (`ordenes`) |
| Pagos | Pendiente (`pagos`, adaptador) |
| Lives | Pendiente (`lives`) |
| Chat / stock en vivo | Pendiente (`chat`, Channels) |

Relacionadas: [[shopping-live-seguridad]], [[shopping-live-qa]].
