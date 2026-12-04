import db from '../../config/database';
import crypto from 'node:crypto';

export const DIAS_SEMANA = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO', 'DOMINGO'] as const;
export type DiaSemana = (typeof DIAS_SEMANA)[number];

export function obtenerDiaSemanaActual(): DiaSemana {
  const mapa: DiaSemana[] = ['DOMINGO', 'LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO'];
  return mapa[new Date().getDay()];
}

export interface Granja {
  id: string;
  nombre: string;
  ubicacion: string | null;
  dias_pedido: string;
  activa: number;
  creado_en: string;
}

export interface ResumenGranja {
  granja_id: string;
  granja: string;
  ubicacion: string | null;
  dias_pedido: string;
  total_entradas: number;
  total_salidas: number;
  total_muertes: number;
  poblacion_actual: number;
  tasa_mortalidad_pct: number;
  total_usuarios: number;
}

export const GranjaModel = {
  listarTodasConResumen(): ResumenGranja[] {
    const stmt = db.prepare(`
      SELECT
        v.*,
        (SELECT COUNT(*) FROM usuarios u WHERE u.granja_id = v.granja_id AND u.activo = 1) AS total_usuarios
      FROM vista_resumen_granjas v
      ORDER BY v.granja ASC
    `);
    return stmt.all() as ResumenGranja[];
  },

  obtenerResumenPorId(granjaId: string): ResumenGranja | undefined {
    const stmt = db.prepare(`
      SELECT
        v.*,
        (SELECT COUNT(*) FROM usuarios u WHERE u.granja_id = v.granja_id AND u.activo = 1) AS total_usuarios
      FROM vista_resumen_granjas v
      WHERE v.granja_id = ?
    `);
    return stmt.get(granjaId) as ResumenGranja | undefined;
  },

  buscarPorNombre(nombre: string): Granja | undefined {
    const stmt = db.prepare('SELECT * FROM granjas WHERE LOWER(nombre) = LOWER(?) AND eliminado_en IS NULL');
    return stmt.get(nombre) as Granja | undefined;
  },

  crearGranja(nombre: string, ubicacion: string, diasPedido?: string): Granja {
    const id = crypto.randomUUID();
    const dias = diasPedido || 'LUNES,MARTES,MIERCOLES,JUEVES,VIERNES,SABADO,DOMINGO';
    const stmt = db.prepare(`
      INSERT INTO granjas (id, nombre, ubicacion, dias_pedido)
      VALUES (?, ?, ?, ?)
    `);
    stmt.run(id, nombre, ubicacion || null, dias);
    try {
      db.pragma('wal_checkpoint(PASSIVE)');
    } catch {}
    return {
      id,
      nombre,
      ubicacion: ubicacion || null,
      dias_pedido: dias,
      activa: 1,
      creado_en: new Date().toISOString(),
    };
  },

  actualizarDiasPedido(granjaId: string, dias: DiaSemana[]): ResumenGranja | undefined {
    const diasTexto = dias.join(',');
    const stmt = db.prepare(`
      UPDATE granjas
      SET dias_pedido = ?, actualizado_en = datetime('now', 'localtime')
      WHERE id = ?
    `);
    stmt.run(diasTexto, granjaId);
    try {
      db.pragma('wal_checkpoint(PASSIVE)');
    } catch {}
    return this.obtenerResumenPorId(granjaId);
  },
};
