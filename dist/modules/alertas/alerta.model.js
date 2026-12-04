"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AlertaModel = void 0;
exports.suscribirAlertaStream = suscribirAlertaStream;
const database_1 = __importDefault(require("../../config/database"));
const node_crypto_1 = __importDefault(require("node:crypto"));
const suscriptores = [];
function suscribirAlertaStream(fn) {
    suscriptores.push(fn);
    return () => {
        const idx = suscriptores.indexOf(fn);
        if (idx !== -1)
            suscriptores.splice(idx, 1);
    };
}
exports.AlertaModel = {
    crearAlerta(params) {
        const id = node_crypto_1.default.randomUUID();
        const fechaRow = database_1.default.prepare("SELECT datetime('now', 'localtime') AS ahora").get();
        const fecha = fechaRow.ahora;
        database_1.default.prepare(`
      INSERT INTO alertas (id, granja_id, usuario_id, pedido_id, tipo, titulo, mensaje, leida, fecha)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
    `).run(id, params.granjaId, params.usuarioId, params.pedidoId || null, params.tipo, params.titulo, params.mensaje, fecha);
        try {
            database_1.default.pragma('wal_checkpoint(PASSIVE)');
        }
        catch { }
        const nuevaAlerta = {
            id,
            granja_id: params.granjaId,
            usuario_id: params.usuarioId,
            pedido_id: params.pedidoId || null,
            tipo: params.tipo,
            titulo: params.titulo,
            mensaje: params.mensaje,
            leida: 0,
            fecha,
        };
        // Notificación en tiempo real instantánea (< 50ms) a todas las pantallas activas
        for (const sub of suscriptores) {
            try {
                sub(nuevaAlerta);
            }
            catch { }
        }
        return nuevaAlerta;
    },
    listarAlertas(granjaId) {
        const alertas = (granjaId
            ? database_1.default
                .prepare(`
            SELECT a.*, g.nombre AS granja_nombre, u.nombre AS usuario_nombre
            FROM alertas a
            LEFT JOIN granjas g ON g.id = a.granja_id
            LEFT JOIN usuarios u ON u.id = a.usuario_id
            WHERE a.granja_id = ?
            ORDER BY a.fecha DESC, a.rowid DESC
            LIMIT 100
          `)
                .all(granjaId)
            : database_1.default
                .prepare(`
            SELECT a.*, g.nombre AS granja_nombre, u.nombre AS usuario_nombre
            FROM alertas a
            LEFT JOIN granjas g ON g.id = a.granja_id
            LEFT JOIN usuarios u ON u.id = a.usuario_id
            ORDER BY a.fecha DESC, a.rowid DESC
            LIMIT 100
          `)
                .all());
        const conteoRow = database_1.default.prepare('SELECT COUNT(*) AS total FROM alertas WHERE leida = 0').get();
        return {
            alertas,
            no_leidas: conteoRow.total,
        };
    },
    marcarLeida(id) {
        database_1.default.prepare('UPDATE alertas SET leida = 1 WHERE id = ?').run(id);
        try {
            database_1.default.pragma('wal_checkpoint(PASSIVE)');
        }
        catch { }
    },
    marcarTodasLeidas() {
        database_1.default.prepare('UPDATE alertas SET leida = 1 WHERE leida = 0').run();
        try {
            database_1.default.pragma('wal_checkpoint(PASSIVE)');
        }
        catch { }
    },
};
