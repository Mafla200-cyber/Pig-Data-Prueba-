import db from '../../config/database';
import crypto from 'node:crypto';

export type EstadoPedido = 'PENDIENTE' | 'RECIBIDO';

export interface PedidoAlimento {
  id: string;
  granja_id: string;
  granja_nombre?: string;
  alimento_id: string;
  alimento_nombre?: string;
  presentacion?: string;
  usuario_id: string;
  solicitado_por?: string;
  cantidad: number;
  observacion: string | null;
  estado: EstadoPedido;
  fecha_pedido: string;
  fecha_recepcion: string | null;
  recibido_por_id: string | null;
  recibido_por_nombre?: string | null;
}

export const PedidoModel = {
  crearPedido(params: {
    granjaId: string;
    alimentoId: string;
    usuarioId: string;
    cantidad: number;
    observacion: string;
  }): PedidoAlimento {
    const id = crypto.randomUUID();
    const fechaRow = db.prepare("SELECT datetime('now', 'localtime') AS ahora").get() as { ahora: string };
    const fechaPedido = fechaRow.ahora;

    db.prepare(`
      INSERT INTO pedidos_alimentos (id, granja_id, alimento_id, usuario_id, cantidad, observacion, estado, fecha_pedido)
      VALUES (?, ?, ?, ?, ?, ?, 'PENDIENTE', ?)
    `).run(id, params.granjaId, params.alimentoId, params.usuarioId, params.cantidad, params.observacion || null, fechaPedido);

    try {
      db.pragma('wal_checkpoint(PASSIVE)');
    } catch {}

    return this.buscarPorId(id)!;
  },

  buscarPorId(id: string): PedidoAlimento | undefined {
    const stmt = db.prepare(`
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
    return stmt.get(id) as PedidoAlimento | undefined;
  },

  listarPorGranja(granjaId: string): PedidoAlimento[] {
    const stmt = db.prepare(`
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
    return stmt.all(granjaId) as PedidoAlimento[];
  },

  confirmarRecepcion(pedidoId: string, usuarioId: string): PedidoAlimento | undefined {
    const fechaRow = db.prepare("SELECT datetime('now', 'localtime') AS ahora").get() as { ahora: string };
    const fechaRecepcion = fechaRow.ahora;

    db.prepare(`
      UPDATE pedidos_alimentos
      SET estado = 'RECIBIDO',
          fecha_recepcion = ?,
          recibido_por_id = ?
      WHERE id = ?
    `).run(fechaRecepcion, usuarioId, pedidoId);

    try {
      db.pragma('wal_checkpoint(PASSIVE)');
    } catch {}

    return this.buscarPorId(pedidoId);
  },
};
