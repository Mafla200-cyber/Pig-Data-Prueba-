# Documento Técnico de Cambios — GOLOSO Pig Data ERP

Resumen completo de la arquitectura, base de datos y módulos implementados.

---

## 1. Base de Datos Única (`BD/pig_data.db`)

* Se eliminó la carpeta redundante `database/` para dejar únicamente **`BD/pig_data.db`** (conectada directamente con DBeaver).
* **Tablas del sistema:**
  1. **`granjas`**: incluye la columna `dias_pedido` (días habilitados de `LUNES` a `DOMINGO` por granja).
  2. **`usuarios`**: usuarios vinculados a su `granja_id` con roles `ADMIN`, `USUARIO` y `VISUALIZADOR`.
  3. **`movimientos`**: registro de `ENTRADA`, `SALIDA` y `MORTALIDAD` de cerdos por granja.
  4. **`alimentos`**: inventario y catálogo de alimentos guardados por granja (`nombre`, `presentacion`, `stock_actual`).
  5. **`pedidos_alimentos`**: solicitudes de alimento por granja con estados `PENDIENTE` y `RECIBIDO`, usuario solicitante, fecha/hora de solicitud, usuario que recepciona y fecha/hora de llegada.
  6. **`alertas`**: módulo de notificaciones para el Administrador (`NUEVO_PEDIDO` y `PEDIDO_RECIBIDO`) con trazabilidad de quién ejecutó la acción, en qué granja y en qué momento exacto.

---

## 2. Identidad Visual Corporativa (GOLOSO — Rojo y Blanco)

* **Colores Empresariales:** Rojo corporativo (`#b91c1c` / `#881313`), blanco (`#ffffff`) y gris pizarra (`#111827`).
* **Logo Oficial:** Integrado en [public/img/logo-goloso.jpg](file:///c:/Users/APRENDIZSENA/Desktop/Pig_Data/public/img/logo-goloso.jpg), visible en la pantalla de Login ([public/index.html](file:///c:/Users/APRENDIZSENA/Desktop/Pig_Data/public/index.html)) y en la cabecera superior del ERP ([public/dashboard.html](file:///c:/Users/APRENDIZSENA/Desktop/Pig_Data/public/dashboard.html)).
* **Diseño B2B Serio:** Se eliminaron los emojis infantiles y se reemplazaron por tipografía técnica corporativa, etiquetas de estado de alto contraste y tablas empresariales adaptables a celular.

---

## 3. Nuevos Módulos Backend (`src/modules/`)

1. **Módulo de Alimentos ([src/modules/alimentos/](file:///c:/Users/APRENDIZSENA/Desktop/Pig_Data/src/modules/alimentos/alimento.controller.ts)):**
   * `GET /api/alimentos/granja/:granjaId`: lista los alimentos guardados y su stock disponible en la granja.
   * `POST /api/alimentos`: permite guardar nuevos tipos de alimento o incrementar el stock en bodega.
2. **Módulo de Pedidos ([src/modules/pedidos/](file:///c:/Users/APRENDIZSENA/Desktop/Pig_Data/src/modules/pedidos/pedido.controller.ts)):**
   * `GET /api/pedidos/granja/:granjaId`: consulta los pedidos de la granja y verifica si el día actual está habilitado para pedir.
   * `POST /api/pedidos`:
     * Verifica si el día actual (`LUNES` a `DOMINGO`) está autorizado en la parametrización de esa granja.
     * Si el día **no** está disponible, bloquea el pedido (`403`) y muestra una alerta al usuario indicando qué días están autorizados.
     * Si el día está disponible, guarda el pedido como `PENDIENTE` y envía una **alerta inmediata al Administrador** con el nombre del usuario, granja, alimento, cantidad y fecha/hora exacta.
   * `PATCH /api/pedidos/:id/confirmar`:
     * Permite al usuario confirmar cuando llega el pedido a la granja.
     * Cambia el estado a `RECIBIDO`, suma automáticamente la cantidad recibida al `stock_actual` del alimento y envía una **alerta al Administrador** confirmando quién lo recibió y en qué momento.
3. **Módulo de Alertas ([src/modules/alertas/](file:///c:/Users/APRENDIZSENA/Desktop/Pig_Data/src/modules/alertas/alerta.controller.ts)):**
   * `GET /api/alertas`: lista todas las alertas para el Administrador y el contador de no leídas.
   * `PATCH /api/alertas/:id/leer` y `PATCH /api/alertas/leer-todas`: control de lectura de alertas.
4. **Parametrización de Días por Granja ([src/modules/granjas/granja.controller.ts](file:///c:/Users/APRENDIZSENA/Desktop/Pig_Data/src/modules/granjas/granja.controller.ts)):**
   * `PUT /api/granjas/:id/dias-pedido`: permite al Administrador habilitar o deshabilitar cualquier día de `LUNES` a `DOMINGO` por cada granja de forma independiente.

---

## 4. Cola Offline Visible y Notificaciones Ultra-Rápidas en Tiempo Real

1. **Bandeja Visual de Pedidos en Cola Offline:**
   * Cuando el usuario o granjero realiza un pedido sin conexión a internet, se almacena en el dispositivo (`localStorage`) y se presenta inmediatamente en una sección destacada: **`⚡ PEDIDOS EN COLA OFFLINE`**.
   * Muestra la tabla de pedidos pendientes con: alimento, cantidad, granja, fecha y hora local, estado `⏳ En Cola (Esperando internet)` y opción de cancelación local.
2. **Sincronización Instantánea y Automática al Detectar Red:**
   * Sensor reactivo en tiempo real (`online` listener + verificación de conectividad activa cada 2 segundos hacia `/api/health`).
   * Apenas el celular o PC recupera señal Wi-Fi o datos, vacía la cola y guarda los pedidos en la base de datos `BD/pig_data.db` sin que el usuario tenga que presionar nada.
3. **Notificación Inmediata al Administrador (Server-Sent Events — SSE):**
   * Endpoint de streaming `/api/alertas/stream` que notifica a la pantalla del Administrador en menos de **50 milisegundos**.
   * Dispara un sonido sutil de campana (Web Audio API nativo) y una tarjeta flotante (**Toast Notification**) en la esquina superior de la pantalla indicando quién pidió alimento, cuánto pidió y a qué hora exacta.
