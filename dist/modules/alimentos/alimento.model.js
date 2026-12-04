"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AlimentoModel = void 0;
const database_1 = __importDefault(require("../../config/database"));
const node_crypto_1 = __importDefault(require("node:crypto"));
exports.AlimentoModel = {
    // Asegura que cada granja tenga un catálogo base inicial de alimentos si está vacío
    asegurarCatalogoBaseGranja(granjaId) {
        const conteo = database_1.default
            .prepare('SELECT COUNT(*) AS total FROM alimentos WHERE granja_id = ?')
            .get(granjaId);
        if (conteo.total > 0)
            return;
        const insert = database_1.default.prepare(`
      INSERT INTO alimentos (id, granja_id, nombre, presentacion, stock_actual)
      VALUES (?, ?, ?, ?, ?)
    `);
        insert.run(node_crypto_1.default.randomUUID(), granjaId, 'Preiniciador Fase 1', 'Bulto 40kg', 20);
        insert.run(node_crypto_1.default.randomUUID(), granjaId, 'Concentrado Levante', 'Bulto 40kg', 35);
        insert.run(node_crypto_1.default.randomUUID(), granjaId, 'Concentrado Engorde Final', 'Bulto 40kg', 50);
        try {
            database_1.default.pragma('wal_checkpoint(PASSIVE)');
        }
        catch { }
    },
    listarPorGranja(granjaId) {
        this.asegurarCatalogoBaseGranja(granjaId);
        const stmt = database_1.default.prepare(`
      SELECT * FROM alimentos
      WHERE granja_id = ?
      ORDER BY nombre ASC
    `);
        return stmt.all(granjaId);
    },
    buscarPorId(id) {
        const stmt = database_1.default.prepare('SELECT * FROM alimentos WHERE id = ?');
        return stmt.get(id);
    },
    // Guarda un nuevo alimento o incrementa el stock si ya existe con ese nombre en la granja
    guardarAlimento(granjaId, nombre, presentacion, cantidadStock) {
        const existente = database_1.default
            .prepare('SELECT * FROM alimentos WHERE granja_id = ? AND LOWER(nombre) = LOWER(?)')
            .get(granjaId, nombre);
        if (existente) {
            database_1.default.prepare(`
        UPDATE alimentos
        SET stock_actual = stock_actual + ?,
            presentacion = ?,
            actualizado_en = datetime('now', 'localtime')
        WHERE id = ?
      `).run(cantidadStock, presentacion, existente.id);
            try {
                database_1.default.pragma('wal_checkpoint(PASSIVE)');
            }
            catch { }
            return this.buscarPorId(existente.id);
        }
        const id = node_crypto_1.default.randomUUID();
        database_1.default.prepare(`
      INSERT INTO alimentos (id, granja_id, nombre, presentacion, stock_actual)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, granjaId, nombre, presentacion, cantidadStock);
        try {
            database_1.default.pragma('wal_checkpoint(PASSIVE)');
        }
        catch { }
        return this.buscarPorId(id);
    },
    incrementarStock(alimentoId, cantidad) {
        database_1.default.prepare(`
      UPDATE alimentos
      SET stock_actual = stock_actual + ?,
          actualizado_en = datetime('now', 'localtime')
      WHERE id = ?
    `).run(cantidad, alimentoId);
        try {
            database_1.default.pragma('wal_checkpoint(PASSIVE)');
        }
        catch { }
    },
};
