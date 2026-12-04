"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CerdoModel = void 0;
const database_1 = __importDefault(require("../../config/database"));
const node_crypto_1 = __importDefault(require("node:crypto"));
const granja_model_1 = require("../granjas/granja.model");
exports.CerdoModel = {
    // Registra una entrada, salida o muerte de cerdos en una granja
    registrarMovimiento(granjaId, usuarioId, tipo, cantidad, observacion, idPersonalizado) {
        // Evita error si un mismo sync_id offline se envía dos veces
        const existente = idPersonalizado
            ? database_1.default.prepare('SELECT * FROM movimientos WHERE id = ?').get(idPersonalizado)
            : undefined;
        if (existente) {
            return existente;
        }
        const id = idPersonalizado || node_crypto_1.default.randomUUID();
        const stmt = database_1.default.prepare(`
      INSERT INTO movimientos (id, granja_id, usuario_id, tipo, cantidad, observacion)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
        stmt.run(id, granjaId, usuarioId, tipo, cantidad, observacion || null);
        // Sincronizamos el archivo .db principal para que DBeaver vea el cambio al instante
        try {
            database_1.default.pragma('wal_checkpoint(PASSIVE)');
        }
        catch {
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
    listarMovimientosPorGranja(granjaId) {
        const stmt = database_1.default.prepare(`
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
        return stmt.all(granjaId);
    },
    // Obtiene las métricas calculadas (población actual y tasa de mortalidad %) de la granja
    obtenerResumenGranja(granjaId) {
        return granja_model_1.GranjaModel.obtenerResumenPorId(granjaId);
    },
};
