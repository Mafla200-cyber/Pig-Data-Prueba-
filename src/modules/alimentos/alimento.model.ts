import db from '../../config/database';
import crypto from 'node:crypto';

export interface Alimento {
  id: string;
  granja_id: string;
  nombre: string;
  presentacion: string;
  stock_actual: number;
  creado_en: string;
  actualizado_en: string;
}

export const AlimentoModel = {
  // Asegura que cada granja tenga un catálogo base inicial de alimentos si está vacío
  asegurarCatalogoBaseGranja(granjaId: string): void {
    const conteo = db
      .prepare('SELECT COUNT(*) AS total FROM alimentos WHERE granja_id = ?')
      .get(granjaId) as { total: number };

    if (conteo.total > 0) return;

    const insert = db.prepare(`
      INSERT INTO alimentos (id, granja_id, nombre, presentacion, stock_actual)
      VALUES (?, ?, ?, ?, ?)
    `);

    insert.run(crypto.randomUUID(), granjaId, 'Preiniciador Fase 1', 'Bulto 40kg', 20);
    insert.run(crypto.randomUUID(), granjaId, 'Concentrado Levante', 'Bulto 40kg', 35);
    insert.run(crypto.randomUUID(), granjaId, 'Concentrado Engorde Final', 'Bulto 40kg', 50);

    try {
      db.pragma('wal_checkpoint(PASSIVE)');
    } catch {}
  },

  listarPorGranja(granjaId: string): Alimento[] {
    this.asegurarCatalogoBaseGranja(granjaId);
    const stmt = db.prepare(`
      SELECT * FROM alimentos
      WHERE granja_id = ?
      ORDER BY nombre ASC
    `);
    return stmt.all(granjaId) as Alimento[];
  },

  buscarPorId(id: string): Alimento | undefined {
    const stmt = db.prepare('SELECT * FROM alimentos WHERE id = ?');
    return stmt.get(id) as Alimento | undefined;
  },

  // Guarda un nuevo alimento o incrementa el stock si ya existe con ese nombre en la granja
  guardarAlimento(granjaId: string, nombre: string, presentacion: string, cantidadStock: number): Alimento {
    const existente = db
      .prepare('SELECT * FROM alimentos WHERE granja_id = ? AND LOWER(nombre) = LOWER(?)')
      .get(granjaId, nombre) as Alimento | undefined;

    if (existente) {
      db.prepare(`
        UPDATE alimentos
        SET stock_actual = stock_actual + ?,
            presentacion = ?,
            actualizado_en = datetime('now', 'localtime')
        WHERE id = ?
      `).run(cantidadStock, presentacion, existente.id);

      try {
        db.pragma('wal_checkpoint(PASSIVE)');
      } catch {}

      return this.buscarPorId(existente.id)!;
    }

    const id = crypto.randomUUID();
    db.prepare(`
      INSERT INTO alimentos (id, granja_id, nombre, presentacion, stock_actual)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, granjaId, nombre, presentacion, cantidadStock);

    try {
      db.pragma('wal_checkpoint(PASSIVE)');
    } catch {}

    return this.buscarPorId(id)!;
  },

  incrementarStock(alimentoId: string, cantidad: number): void {
    db.prepare(`
      UPDATE alimentos
      SET stock_actual = stock_actual + ?,
          actualizado_en = datetime('now', 'localtime')
      WHERE id = ?
    `).run(cantidad, alimentoId);

    try {
      db.pragma('wal_checkpoint(PASSIVE)');
    } catch {}
  },
};
