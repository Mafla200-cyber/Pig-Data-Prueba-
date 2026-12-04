"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.GranjaModel = exports.DIAS_SEMANA = void 0;
exports.obtenerDiaSemanaActual = obtenerDiaSemanaActual;
const database_1 = __importDefault(require("../../config/database"));
const node_crypto_1 = __importDefault(require("node:crypto"));
exports.DIAS_SEMANA = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO', 'DOMINGO'];
function obtenerDiaSemanaActual() {
    const mapa = ['DOMINGO', 'LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO'];
    return mapa[new Date().getDay()];
}
exports.GranjaModel = {
    listarTodasConResumen() {
        const stmt = database_1.default.prepare(`
      SELECT
        v.*,
        (SELECT COUNT(*) FROM usuarios u WHERE u.granja_id = v.granja_id AND u.activo = 1) AS total_usuarios
      FROM vista_resumen_granjas v
      ORDER BY v.granja ASC
    `);
        return stmt.all();
    },
    obtenerResumenPorId(granjaId) {
        const stmt = database_1.default.prepare(`
      SELECT
        v.*,
        (SELECT COUNT(*) FROM usuarios u WHERE u.granja_id = v.granja_id AND u.activo = 1) AS total_usuarios
      FROM vista_resumen_granjas v
      WHERE v.granja_id = ?
    `);
        return stmt.get(granjaId);
    },
    buscarPorNombre(nombre) {
        const stmt = database_1.default.prepare('SELECT * FROM granjas WHERE LOWER(nombre) = LOWER(?) AND eliminado_en IS NULL');
        return stmt.get(nombre);
    },
    crearGranja(nombre, ubicacion, diasPedido) {
        const id = node_crypto_1.default.randomUUID();
        const dias = diasPedido || 'LUNES,MARTES,MIERCOLES,JUEVES,VIERNES,SABADO,DOMINGO';
        const stmt = database_1.default.prepare(`
      INSERT INTO granjas (id, nombre, ubicacion, dias_pedido)
      VALUES (?, ?, ?, ?)
    `);
        stmt.run(id, nombre, ubicacion || null, dias);
        try {
            database_1.default.pragma('wal_checkpoint(PASSIVE)');
        }
        catch { }
        return {
            id,
            nombre,
            ubicacion: ubicacion || null,
            dias_pedido: dias,
            activa: 1,
            creado_en: new Date().toISOString(),
        };
    },
    actualizarDiasPedido(granjaId, dias) {
        const diasTexto = dias.join(',');
        const stmt = database_1.default.prepare(`
      UPDATE granjas
      SET dias_pedido = ?, actualizado_en = datetime('now', 'localtime')
      WHERE id = ?
    `);
        stmt.run(diasTexto, granjaId);
        try {
            database_1.default.pragma('wal_checkpoint(PASSIVE)');
        }
        catch { }
        return this.obtenerResumenPorId(granjaId);
    },
};
