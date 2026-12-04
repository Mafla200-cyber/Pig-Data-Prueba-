import db from '../../config/database';
import crypto from 'node:crypto';
import { GranjaModel, ResumenGranja } from '../granjas/granja.model';

export type TipoMovimiento = 'ENTRADA' | 'SALIDA' | 'MORTALIDAD';

export interface MovimientoCerdo {
  id: string;
  granja_id: string;
  usuario_id: string;
  tipo: TipoMovimiento;
  cantidad: number;
  observacion: string | null;
  fecha: string;
  registrado_por?: string;
}

export const CerdoModel = {
  // Registra una entrada, salida o muerte de cerdos en una granja
  registrarMovimiento(
    granjaId: string,
    usuarioId: string,
    tipo: TipoMovimiento,
    cantidad: number,
    observacion: string,
    idPersonalizado?: string
  ): MovimientoCerdo {
    // Evita error si un mismo sync_id offline se envía dos veces
    const existente = idPersonalizado
      ? (db.prepare('SELECT * FROM movimientos WHERE id = ?').get(idPersonalizado) as MovimientoCerdo | undefined)
      : undefined;
    if (existente) {
      return existente;
    }

    const id = idPersonalizado || crypto.randomUUID();
    const stmt = db.prepare(`
      INSERT INTO movimientos (id, granja_id, usuario_id, tipo, cantidad, observacion)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, granjaId, usuarioId, tipo, cantidad, observacion || null);

    // Sincronizamos el archivo .db principal para que DBeaver vea el cambio al instante
    try {
      db.pragma('wal_checkpoint(PASSIVE)');
    } catch {
      // Ignorar si DBeaver está leyendo en ese instante
    }

    return {
      id,
      granja_id: granjaId,
      usuario_id: usuarioId,
      tipo,
      cantidad,
      observacion: observacion || null,
      fecha: new Date().toISOString(),
    };
  },

  // Lista el historial de movimientos de una granja específica
  listarMovimientosPorGranja(granjaId: string): MovimientoCerdo[] {
    const stmt = db.prepare(`
      SELECT
        m.id,
        m.granja_id,
        m.usuario_id,
        m.tipo,
        m.cantidad,
        m.observacion,
        m.fecha,
        u.nombre AS registrado_por
      FROM movimientos m
      LEFT JOIN usuarios u ON u.id = m.usuario_id
      WHERE m.granja_id = ? AND m.eliminado_en IS NULL
      ORDER BY m.fecha DESC, m.creado_en DESC
      LIMIT 100
    `);
    return stmt.all(granjaId) as MovimientoCerdo[];
  },

  // Obtiene las métricas calculadas (población actual y tasa de mortalidad %) de la granja
  obtenerResumenGranja(granjaId: string): ResumenGranja | undefined {
    return GranjaModel.obtenerResumenPorId(granjaId);
  },
};
