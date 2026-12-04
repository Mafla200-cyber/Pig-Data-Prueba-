"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PedidoModel = void 0;
const database_1 = __importDefault(require("../../config/database"));
const node_crypto_1 = __importDefault(require("node:crypto"));
exports.PedidoModel = {
    crearPedido(params) {
        const id = node_crypto_1.default.randomUUID();
        const fechaRow = database_1.default.prepare("SELECT datetime('now', 'localtime') AS ahora").get();
        const fechaPedido = fechaRow.ahora;
        database_1.default.prepare(`
      INSERT INTO pedidos_alimentos (id, granja_id, alimento_id, usuario_id, cantidad, observacion, estado, fecha_pedido)
      VALUES (?, ?, ?, ?, ?, ?, 'PENDIENTE', ?)
    `).run(id, params.granjaId, params.alimentoId, params.usuarioId, params.cantidad, params.observacion || null, fechaPedido);
        try {
            database_1.default.pragma('wal_checkpoint(PASSIVE)');
        }
        catch { }
        return this.buscarPorId(id);
    },
    buscarPorId(id) {
        const stmt = database_1.default.prepare(`
      SELECT
        p.*,
        g.nombre AS granja_nombre,
        a.nombre AS alimento_nombre,
        a.presentacion AS presentacion,
        u.nombre AS solicitado_por,
        ur.nombre AS recibido_por_nombre
      FROM pedidos_alimentos p
      LEFT JOIN granjas g ON g.id = p.granja_id
      LEFT JOIN alimentos a ON a.id = p.alimento_id
      LEFT JOIN usuarios u ON u.id = p.usuario_id
      LEFT JOIN usuarios ur ON ur.id = p.recibido_por_id
      WHERE p.id = ?
    `);
        return stmt.get(id);
    },
    listarPorGranja(granjaId) {
        const stmt = database_1.default.prepare(`
      SELECT
        p.*,
        g.nombre AS granja_nombre,
        a.nombre AS alimento_nombre,
        a.presentacion AS presentacion,
        u.nombre AS solicitado_por,
        ur.nombre AS recibido_por_nombre
      FROM pedidos_alimentos p
      LEFT JOIN granjas g ON g.id = p.granja_id
      LEFT JOIN alimentos a ON a.id = p.alimento_id
      LEFT JOIN usuarios u ON u.id = p.usuario_id
      LEFT JOIN usuarios ur ON ur.id = p.recibido_por_id
      WHERE p.granja_id = ?
      ORDER BY p.fecha_pedido DESC, p.rowid DESC
      LIMIT 100
    `);
        return stmt.all(granjaId);
    },
    confirmarRecepcion(pedidoId, usuarioId) {
        const fechaRow = database_1.default.prepare("SELECT datetime('now', 'localtime') AS ahora").get();
        const fechaRecepcion = fechaRow.ahora;
        database_1.default.prepare(`
      UPDATE pedidos_alimentos
      SET estado = 'RECIBIDO',
          fecha_recepcion = ?,
          recibido_por_id = ?
      WHERE id = ?
    `).run(fechaRecepcion, usuarioId, pedidoId);
        try {
            database_1.default.pragma('wal_checkpoint(PASSIVE)');
        }
        catch { }
        return this.buscarPorId(pedidoId);
    },
};
