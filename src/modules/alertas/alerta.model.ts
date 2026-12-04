import db from '../../config/database';
import crypto from 'node:crypto';

export type TipoAlerta = 'NUEVO_PEDIDO' | 'PEDIDO_RECIBIDO';

export interface Alerta {
  id: string;
  granja_id: string;
  granja_nombre?: string;
  usuario_id: string;
  usuario_nombre?: string;
  pedido_id: string | null;
  tipo: TipoAlerta;
  titulo: string;
  mensaje: string;
  leida: number;
  fecha: string;
}

type AlertaSubscriber = (alerta: Alerta) => void;
const suscriptores: AlertaSubscriber[] = [];

export function suscribirAlertaStream(fn: AlertaSubscriber): () => void {
  suscriptores.push(fn);
  return () => {
    const idx = suscriptores.indexOf(fn);
    if (idx !== -1) suscriptores.splice(idx, 1);
  };
}

export const AlertaModel = {
  crearAlerta(params: {
    granjaId: string;
    usuarioId: string;
    pedidoId?: string;
    tipo: TipoAlerta;
    titulo: string;
    mensaje: string;
  }): Alerta {
    const id = crypto.randomUUID();
    const fechaRow = db.prepare("SELECT datetime('now', 'localtime') AS ahora").get() as { ahora: string };
    const fecha = fechaRow.ahora;

    db.prepare(`
      INSERT INTO alertas (id, granja_id, usuario_id, pedido_id, tipo, titulo, mensaje, leida, fecha)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
    `).run(id, params.granjaId, params.usuarioId, params.pedidoId || null, params.tipo, params.titulo, params.mensaje, fecha);

    try {
      db.pragma('wal_checkpoint(PASSIVE)');
    } catch {}

    const nuevaAlerta: Alerta = {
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
      } catch {}
    }

    return nuevaAlerta;
  },

  listarAlertas(granjaId?: string): { alertas: Alerta[]; no_leidas: number } {
    const alertas = (granjaId
      ? db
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
      : db
          .prepare(`
            SELECT a.*, g.nombre AS granja_nombre, u.nombre AS usuario_nombre
            FROM alertas a
            LEFT JOIN granjas g ON g.id = a.granja_id
            LEFT JOIN usuarios u ON u.id = a.usuario_id
            ORDER BY a.fecha DESC, a.rowid DESC
            LIMIT 100
          `)
          .all()) as Alerta[];

    const conteoRow = db.prepare('SELECT COUNT(*) AS total FROM alertas WHERE leida = 0').get() as { total: number };

    return {
      alertas,
      no_leidas: conteoRow.total,
    };
  },

  marcarLeida(id: string): void {
    db.prepare('UPDATE alertas SET leida = 1 WHERE id = ?').run(id);
    try {
      db.pragma('wal_checkpoint(PASSIVE)');
    } catch {}
  },

  marcarTodasLeidas(): void {
    db.prepare('UPDATE alertas SET leida = 1 WHERE leida = 0').run();
    try {
      db.pragma('wal_checkpoint(PASSIVE)');
    } catch {}
  },
};
