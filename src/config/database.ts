// Conexión central a la base de datos SQLite (BD/pig_data.db)

import Database from 'better-sqlite3';
import path from 'node:path';

const dbPath = path.resolve(__dirname, '../../BD/pig_data.db');

const db = new Database(dbPath, { timeout: 5000 });

db.pragma('busy_timeout = 5000');
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');
db.pragma('foreign_keys = ON');

// 1. Tablas principales del sistema
db.exec(`
CREATE TABLE IF NOT EXISTS granjas (
    id              TEXT PRIMARY KEY,
    nombre          TEXT NOT NULL UNIQUE,
    ubicacion       TEXT,
    dias_pedido     TEXT NOT NULL DEFAULT 'LUNES,MARTES,MIERCOLES,JUEVES,VIERNES,SABADO,DOMINGO',
    activa          INTEGER NOT NULL DEFAULT 1 CHECK (activa IN (0, 1)),
    creado_en       TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    actualizado_en  TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    eliminado_en    TEXT
);

CREATE TABLE IF NOT EXISTS usuarios (
    id              TEXT PRIMARY KEY,
    nombre          TEXT NOT NULL,
    usuario         TEXT NOT NULL UNIQUE,
    password_hash   TEXT NOT NULL,
    rol             TEXT NOT NULL CHECK (rol IN ('ADMIN', 'USUARIO', 'VISUALIZADOR')),
    granja_id       TEXT REFERENCES granjas(id),
    permisos        TEXT DEFAULT NULL,
    activo          INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
    creado_en       TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    actualizado_en  TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS movimientos (
    id              TEXT PRIMARY KEY,
    granja_id       TEXT NOT NULL,
    usuario_id      TEXT NOT NULL,
    tipo            TEXT NOT NULL CHECK (tipo IN ('ENTRADA', 'SALIDA', 'MORTALIDAD')),
    cantidad        INTEGER NOT NULL CHECK (cantidad > 0),
    observacion     TEXT,
    fecha           TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    creado_en       TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    actualizado_en  TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    eliminado_en    TEXT,
    FOREIGN KEY (granja_id) REFERENCES granjas(id) ON DELETE RESTRICT,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS alimentos (
    id              TEXT PRIMARY KEY,
    granja_id       TEXT NOT NULL,
    nombre          TEXT NOT NULL,
    presentacion    TEXT NOT NULL DEFAULT 'Bulto 40kg',
    stock_actual    INTEGER NOT NULL DEFAULT 0 CHECK (stock_actual >= 0),
    creado_en       TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    actualizado_en  TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (granja_id) REFERENCES granjas(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS pedidos_alimentos (
    id                TEXT PRIMARY KEY,
    granja_id         TEXT NOT NULL,
    alimento_id       TEXT NOT NULL,
    usuario_id        TEXT NOT NULL,
    cantidad          INTEGER NOT NULL CHECK (cantidad > 0),
    observacion       TEXT,
    estado            TEXT NOT NULL DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE', 'RECIBIDO')),
    fecha_pedido      TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    fecha_recepcion   TEXT,
    recibido_por_id   TEXT REFERENCES usuarios(id),
    FOREIGN KEY (granja_id) REFERENCES granjas(id) ON DELETE RESTRICT,
    FOREIGN KEY (alimento_id) REFERENCES alimentos(id) ON DELETE RESTRICT,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS alertas (
    id                TEXT PRIMARY KEY,
    granja_id         TEXT NOT NULL,
    usuario_id        TEXT NOT NULL,
    pedido_id         TEXT REFERENCES pedidos_alimentos(id),
    tipo              TEXT NOT NULL CHECK (tipo IN ('NUEVO_PEDIDO', 'PEDIDO_RECIBIDO')),
    titulo            TEXT NOT NULL,
    mensaje           TEXT NOT NULL,
    leida             INTEGER NOT NULL DEFAULT 0 CHECK (leida IN (0, 1)),
    fecha             TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (granja_id) REFERENCES granjas(id) ON DELETE RESTRICT,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_movimientos_granja_id ON movimientos(granja_id);
CREATE INDEX IF NOT EXISTS idx_movimientos_fecha     ON movimientos(fecha);
CREATE INDEX IF NOT EXISTS idx_alimentos_granja_id   ON alimentos(granja_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_granja_id     ON pedidos_alimentos(granja_id);
CREATE INDEX IF NOT EXISTS idx_alertas_leida         ON alertas(leida);
`);

// 2. Migraciones automáticas para columnas nuevas en tablas existentes
const columnasUsuarios = db.prepare('PRAGMA table_info(usuarios)').all() as { name: string }[];
if (!columnasUsuarios.some((col) => col.name === 'granja_id')) {
  db.exec('ALTER TABLE usuarios ADD COLUMN granja_id TEXT REFERENCES granjas(id);');
}
if (!columnasUsuarios.some((col) => col.name === 'permisos')) {
  db.exec('ALTER TABLE usuarios ADD COLUMN permisos TEXT DEFAULT NULL;');
}

// Inicializar permisos por defecto en usuarios existentes que aún no tengan permisos explícitos
const presetsIniciales: Record<string, string> = {
  ADMIN: JSON.stringify([
    'ver_cerdos',
    'registrar_movimientos',
    'ver_alimentos',
    'guardar_alimentos',
    'crear_pedidos',
    'confirmar_pedidos',
    'cambiar_granja',
    'gestionar_granjas',
    'gestionar_usuarios',
    'ver_alertas',
  ]),
  USUARIO: JSON.stringify([
    'ver_cerdos',
    'registrar_movimientos',
    'ver_alimentos',
    'guardar_alimentos',
    'crear_pedidos',
    'confirmar_pedidos',
  ]),
  VISUALIZADOR: JSON.stringify(['ver_cerdos', 'ver_alimentos']),
};

for (const [rol, jsonPermisos] of Object.entries(presetsIniciales)) {
  db.prepare("UPDATE usuarios SET permisos = ? WHERE rol = ? AND (permisos IS NULL OR TRIM(permisos) = '')").run(
    jsonPermisos,
    rol
  );
}

const columnasGranjas = db.prepare('PRAGMA table_info(granjas)').all() as { name: string }[];
if (!columnasGranjas.some((col) => col.name === 'dias_pedido')) {
  db.exec(
    "ALTER TABLE granjas ADD COLUMN dias_pedido TEXT NOT NULL DEFAULT 'LUNES,MARTES,MIERCOLES,JUEVES,VIERNES,SABADO,DOMINGO';"
  );
}

// 3. Vista de resumen por granja (incluye dias_pedido configurados por granja)
db.exec(`
DROP VIEW IF EXISTS vista_resumen_granjas;
CREATE VIEW vista_resumen_granjas AS
SELECT
    g.id AS granja_id,
    g.nombre AS granja,
    g.ubicacion,
    g.dias_pedido,
    COALESCE(SUM(CASE WHEN m.tipo = 'ENTRADA'    THEN m.cantidad ELSE 0 END), 0) AS total_entradas,
    COALESCE(SUM(CASE WHEN m.tipo = 'SALIDA'     THEN m.cantidad ELSE 0 END), 0) AS total_salidas,
    COALESCE(SUM(CASE WHEN m.tipo = 'MORTALIDAD' THEN m.cantidad ELSE 0 END), 0) AS total_muertes,
    COALESCE(SUM(
        CASE
            WHEN m.tipo = 'ENTRADA' THEN m.cantidad
            WHEN m.tipo IN ('SALIDA', 'MORTALIDAD') THEN -m.cantidad
            ELSE 0
        END
    ), 0) AS poblacion_actual,
    CASE
        WHEN COALESCE(SUM(CASE WHEN m.tipo = 'ENTRADA' THEN m.cantidad ELSE 0 END), 0) = 0 THEN 0.0
        ELSE ROUND(
            (CAST(COALESCE(SUM(CASE WHEN m.tipo = 'MORTALIDAD' THEN m.cantidad ELSE 0 END), 0) AS REAL) * 100.0)
            / COALESCE(SUM(CASE WHEN m.tipo = 'ENTRADA' THEN m.cantidad ELSE 0 END), 0),
            2
        )
    END AS tasa_mortalidad_pct
FROM granjas g
LEFT JOIN movimientos m
    ON m.granja_id = g.id
    AND m.eliminado_en IS NULL
WHERE g.eliminado_en IS NULL
GROUP BY g.id, g.nombre, g.ubicacion, g.dias_pedido;
`);

export default db;
