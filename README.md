# GOLOSO — Pig Data ERP (Prototipo / Prueba Funcional)

![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22_LTS-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.21-000000?logo=express&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-WAL_Mode-003B57?logo=sqlite&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Offline--First-B91C1C?logo=pwa&logoColor=white)

Prototipo funcional del sistema corporativo **Pig Data ERP** para **Goloso Carnes (División Agroindustrial)**, desarrollado para validar en campo y ante gerencia el control integral de granjas porcinas, trazabilidad de población/mortalidad, inventario de alimentos, pedidos parametrizados por calendario, alertas en tiempo real y operación móvil **100% Offline-First (PWA)**.

---

## Alcance de la Prueba

Este repositorio contiene la prueba de concepto funcional diseñada para sustituir herramientas *low-code* limitadas por una arquitectura propia, rápida, escalable y operable desde teléfonos móviles dentro de los galpones (incluso sin señal de internet).

### Funcionalidades Principales

1. **Gestión Multi-Granja (Multi-Tenant):**
   * Creación y administración de múltiples sedes/granjas desde el perfil Administrador.
   * Aislamiento estricto por `granja_id`: cada operario o visualizador accede únicamente a la información y registros de su granja asignada.

2. **Control de Acceso Basado en Roles (JWT + RBAC):**
   * **`ADMIN`:** Control total del sistema, creación de granjas, gestión de usuarios, parametrización de días de pedido, centro de alertas y consulta global cambiando de sede activa en vivo.
   * **`USUARIO` (Operario / Granjero):** Registro operativo de movimientos de cerdos, ingreso de alimentos en bodega, solicitud de pedidos y confirmación de recepción en su granja.
   * **`VISUALIZADOR` (Gerencia / Auditoría):** Modo estricto de **solo lectura** para consulta de tableros KPI e historiales sin permisos de escritura.

3. **Trazabilidad Porcina y Cálculo Automático de Mortalidad:**
   * Registro de movimientos por granja: **`ENTRADA`**, **`SALIDA`** y **`MORTALIDAD`**.
   * Validación de reglas de negocio que impide registrar salidas o bajas superiores a la población viva disponible.
   * Cálculo automático en tiempo real mediante vista SQL (`vista_resumen_granjas`) y en memoria offline:
     * **Población Actual:** `Entradas - Salidas - Muertes`
     * **Tasa de Mortalidad (%):** `(Muertes / Entradas) × 100`

4. **Inventario de Bodega y Pedidos de Alimento por Calendario:**
   * Catálogo y control de existencias (`stock_actual`) de alimentos por granja y presentación.
   * **Parametrización de días por granja (`LUNES` a `DOMINGO`):** El Administrador define qué días de la semana cada granja tiene autorizado solicitar alimento; fuera de esos días, el sistema bloquea el pedido y muestra una alerta informativa.
   * **Confirmación de llegada:** Al recepcionar un pedido en granja, cambia su estado a `RECIBIDO`, incrementa automáticamente el stock en bodega y notifica al Administrador.

5. **Centro de Alertas en Tiempo Real (SSE):**
   * Canal de *Server-Sent Events* (`/api/alertas/stream`) con latencia menor a `50 ms`.
   * Notificaciones emergentes (*Toast*) con aviso sonoro para el Administrador detallando **quién** solicitó o confirmó un pedido, en **qué granja**, **qué cantidad** y la **fecha/hora exacta**.

6. **Tecnología PWA Instalable + Modo Offline-First:**
   * Instalable como aplicación nativa en Android/iOS y escritorio (`manifest.json` + iconos adaptables).
   * *Service Worker* (`sw.js`) para apertura instantánea sin conexión y respaldo local de consultas.
   * **Cola Offline Visible:** Si el operario pierde señal en el galpón, los movimientos y pedidos se almacenan localmente en el dispositivo, se listan en la bandeja **`PEDIDOS EN COLA OFFLINE`** y se sincronizan automáticamente con SQLite en cuanto regresa el Wi-Fi o los datos móviles.

---

## Stack Tecnológico

| Capa | Tecnología | Propósito |
| :--- | :--- | :--- |
| **Backend** | Node.js + Express + TypeScript | API REST modular tipada y servidor de archivos PWA |
| **Base de Datos** | SQLite (`better-sqlite3` en modo `WAL`) | Persistencia relacional transaccional de alta velocidad sin servidor externo |
| **Seguridad** | `jsonwebtoken` (JWT) + `bcryptjs` | Autenticación stateless, hash de contraseñas y validación de roles |
| **Frontend** | HTML5 + CSS3 Corporativo + Vanilla JS | Interfaz ligera B2B responsiva (móvil/PC) sin sobrecarga de frameworks |
| **Tiempo Real** | Server-Sent Events (SSE) + Web Audio API | Alertas instantáneas al Administrador sin recargar la página |
| **Offline / Móvil** | Service Worker API + Web App Manifest + `localStorage` | Operación sin internet y sincronización automática en segundo plano |

---

## Arquitectura del Proyecto

El sistema sigue una arquitectura **Modular por Funcionalidades (*Feature-Based MVC*)**, donde cada dominio de negocio encapsula sus propias consultas SQL (`model`), reglas de negocio (`controller`) y rutas HTTP (`routes`):

```text
Pig_Data/
├── BD/
│   └── pig_data.db                     # Base de datos única SQLite (modo WAL)
├── src/
│   ├── config/
│   │   └── database.ts                 # Esquema SQL, índices, migraciones y vistas
│   ├── shared/
│   │   └── auth.middleware.ts          # Verificación JWT y control de acceso por rol
│   ├── modules/
│   │   ├── auth/                       # Login, creación y listado de usuarios por granja
│   │   ├── granjas/                    # Sedes, KPIs globales y parametrización de días
│   │   ├── cerdos/                     # Entradas, salidas, mortalidad e historial
│   │   ├── alimentos/                  # Catálogo y existencias en bodega por granja
│   │   ├── pedidos/                    # Solicitudes, validación de calendario y recepción
│   │   └── alertas/                    # Historial de notificaciones y streaming SSE
│   └── app.ts                          # Punto de entrada Express (Puerto 3000)
├── public/
│   ├── css/style.css                   # Identidad visual corporativa (Rojo, Blanco, Pizarra)
│   ├── img/                            # Logo oficial Goloso e iconos PNG de la PWA
│   ├── js/
│   │   ├── login.js                    # Inicio de sesión con soporte de credenciales en caché
│   │   └── app.js                      # Dashboard, módulos, SSE y motor de cola offline
│   ├── index.html                      # Pantalla de autenticación
│   ├── dashboard.html                  # Panel operativo principal
│   ├── manifest.json                   # Configuración de instalación PWA
│   └── sw.js                           # Service Worker para caché estático y API offline
├── iniciar-pig-data.bat                # Arranque rápido del servidor local en Windows
├── activar-https-pwa.bat               # Túnel HTTPS seguro (Cloudflare) para instalar PWA en móvil
└── package.json
```

---

## Modelo de Datos del Prototipo

```mermaid
erDiagram
    GRANJAS ||--o{ USUARIOS : "asigna"
    GRANJAS ||--o{ MOVIMIENTOS : "registra"
    GRANJAS ||--o{ ALIMENTOS : "almacena"
    GRANJAS ||--o{ PEDIDOS_ALIMENTOS : "solicita"
    GRANJAS ||--o{ ALERTAS : "genera"

    USUARIOS ||--o{ MOVIMIENTOS : "captura"
    USUARIOS ||--o{ PEDIDOS_ALIMENTOS : "crea / recepciona"
    USUARIOS ||--o{ ALERTAS : "origina"

    ALIMENTOS ||--o{ PEDIDOS_ALIMENTOS : "abastece"
    PEDIDOS_ALIMENTOS ||--o{ ALERTAS : "notifica"

    GRANJAS {
        text id PK
        text nombre UK
        text ubicacion
        text dias_pedido
        integer activa
    }

    USUARIOS {
        text id PK
        text nombre
        text usuario UK
        text password_hash
        text rol "ADMIN | USUARIO | VISUALIZADOR"
        text granja_id FK
        integer activo
    }

    MOVIMIENTOS {
        text id PK
        text granja_id FK
        text usuario_id FK
        text tipo "ENTRADA | SALIDA | MORTALIDAD"
        integer cantidad
        text observacion
        text fecha
    }

    ALIMENTOS {
        text id PK
        text granja_id FK
        text nombre
        text presentacion
        integer stock_actual
    }

    PEDIDOS_ALIMENTOS {
        text id PK
        text granja_id FK
        text alimento_id FK
        text usuario_id FK
        integer cantidad
        text estado "PENDIENTE | RECIBIDO"
        text fecha_pedido
        text fecha_recepcion
        text recibido_por_id FK
    }

    ALERTAS {
        text id PK
        text granja_id FK
        text usuario_id FK
        text pedido_id FK
        text tipo "NUEVO_PEDIDO | PEDIDO_RECIBIDO"
        text titulo
        text mensaje
        integer leida
        text fecha
    }
```

---

## Instalación y Ejecución Local

### Requisitos Previos
* **Node.js** `v20+` o `v22 LTS`
* **npm** `v10+`

### Paso a paso

1. **Clonar el repositorio e instalar dependencias:**
   ```bash
   git clone <URL_DEL_REPOSITORIO>
   cd Pig_Data
   npm install
   ```

2. **Iniciar el servidor en modo desarrollo:**
   ```bash
   npm run dev
   ```
   *(En Windows también puedes ejecutar directamente con doble clic `iniciar-pig-data.bat`).*

3. **Abrir en el navegador:**
   * **En PC:** `http://localhost:3000`
   * **En celular (misma red Wi-Fi):** `http://<IP_LOCAL_DEL_PC>:3000`

4. **Instalar como App Nativa (PWA) en Android / iOS:**
   * Los navegadores móviles exigen contexto seguro (`HTTPS`) para empaquetar e instalar una PWA como aplicación nativa.
   * Para pruebas sin dominio publicado, ejecuta `activar-https-pwa.bat` (genera un túnel temporal seguro `https://...trycloudflare.com`), abre ese enlace en Chrome móvil y selecciona **«Instalar aplicación»**.

---

## Credenciales de Prueba (Semilla Automática)

Al iniciar por primera vez, el servidor crea automáticamente la sede **`Granja Principal`** y los perfiles base de demostración:

| Rol | Usuario | Contraseña | Permisos en la Prueba |
| :--- | :--- | :--- | :--- |
| **Administrador** | `admin` | `123456` | Acceso total, multi-granja, creación de usuarios, días de pedido y alertas en vivo |
| **Operario** | `usuario` | `123456` | Registro de cerdos, alimentos, pedidos y confirmación de llegada en su granja |
| **Visualizador** | `visualizador` | `123456` | Consulta de indicadores KPI e historiales en modo solo lectura |

---

## Endpoints Principales de la API

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Público | Autenticación y emisión de token JWT |
| `GET` | `/api/auth/usuarios` | `ADMIN` | Listado de usuarios filtrados por granja |
| `POST` | `/api/auth/usuarios` | `ADMIN` | Registro de nuevo usuario asignado a una granja |
| `GET` | `/api/granjas` | Autenticado | Resumen de granjas y métricas KPI |
| `POST` | `/api/granjas` | `ADMIN` | Creación de una nueva sede/granja |
| `PUT` | `/api/granjas/:id/dias-pedido` | `ADMIN` | Parametrización de días habilitados para pedidos (`LUNES`–`DOMINGO`) |
| `GET` | `/api/cerdos/granja/:granjaId` | Autenticado | KPIs porcinos e historial de movimientos de la granja |
| `POST` | `/api/cerdos/movimientos` | `ADMIN`, `USUARIO` | Registro de entrada, salida o muerte de cerdos |
| `GET` | `/api/alimentos/granja/:granjaId` | Autenticado | Inventario actual de alimentos en bodega |
| `POST` | `/api/alimentos` | `ADMIN`, `USUARIO` | Registro de nuevo alimento o ingreso de stock |
| `GET` | `/api/pedidos/granja/:granjaId` | Autenticado | Historial de pedidos y validación de día permitido |
| `POST` | `/api/pedidos` | `ADMIN`, `USUARIO` | Solicitud de alimento con disparo de alerta al Admin |
| `PATCH` | `/api/pedidos/:id/confirmar` | `ADMIN`, `USUARIO` | Confirmación de llegada, incremento de stock y alerta |
| `GET` | `/api/alertas` | `ADMIN` | Listado de alertas y contador de no leídas |
| `GET` | `/api/alertas/stream` | `ADMIN` | Canal SSE de notificaciones instantáneas en tiempo real |
| `GET` | `/api/health` | Público | Verificación de estado del servidor y conexión SQLite |

---

## Licencia y Uso

Proyecto interno / prototipo técnico desarrollado para **Goloso Carnes — División Agroindustrial**.
