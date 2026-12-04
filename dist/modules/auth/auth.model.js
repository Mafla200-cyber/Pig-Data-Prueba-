"use strict";
//auth es un modulo de control de permisos
//envia los datos a la base de datos 
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthModel = void 0;
const database_1 = __importDefault(require("../../config/database"));
const node_crypto_1 = __importDefault(require("node:crypto"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
exports.AuthModel = {
    // Busca un usuario por su ID en la BD actual
    buscarPorId(id) {
        const stmt = database_1.default.prepare(`
      SELECT u.*, g.nombre AS granja_nombre
      FROM usuarios u
      LEFT JOIN granjas g ON g.id = u.granja_id
      WHERE u.id = ? AND u.activo = 1
    `);
        return stmt.get(id);
    },
    // Busca un usuario por su username junto con el nombre de su granja
    buscarPorUsuario(usuario) {
        const stmt = database_1.default.prepare(`
      SELECT u.*, g.nombre AS granja_nombre
      FROM usuarios u
      LEFT JOIN granjas g ON g.id = u.granja_id
      WHERE u.usuario = ? AND u.activo = 1
    `);
        return stmt.get(usuario);
    },
    // Lista usuarios (opcionalmente filtrados por granja_id)
    listarPorGranja(granjaId) {
        if (granjaId) {
            const stmt = database_1.default.prepare(`
        SELECT u.id, u.nombre, u.usuario, u.rol, u.granja_id, g.nombre AS granja_nombre, u.activo, u.creado_en
        FROM usuarios u
        LEFT JOIN granjas g ON g.id = u.granja_id
        WHERE u.granja_id = ?
        ORDER BY u.creado_en ASC
      `);
            return stmt.all(granjaId);
        }
        const stmt = database_1.default.prepare(`
      SELECT u.id, u.nombre, u.usuario, u.rol, u.granja_id, g.nombre AS granja_nombre, u.activo, u.creado_en
      FROM usuarios u
      LEFT JOIN granjas g ON g.id = u.granja_id
      ORDER BY u.creado_en ASC
    `);
        return stmt.all();
    },
    // Crear un nuevo usuario asignado a una granja específica
    crearUsuario(nombre, usuario, passwordHash, rol, granjaId) {
        const id = node_crypto_1.default.randomUUID();
        const stmt = database_1.default.prepare(`
      INSERT INTO usuarios (id, nombre, usuario, password_hash, rol, granja_id)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
        stmt.run(id, nombre, usuario, passwordHash, rol, granjaId);
        return { id, nombre, usuario, rol, granja_id: granjaId };
    },
    // Crea la primera granja ("Granja Principal") y los 3 usuarios iniciales vinculados a ella
    sembrarDatosIniciales() {
        let granjaPrincipal = database_1.default
            .prepare('SELECT id, nombre FROM granjas WHERE eliminado_en IS NULL ORDER BY creado_en ASC LIMIT 1')
            .get();
        if (!granjaPrincipal) {
            const nuevaGranjaId = node_crypto_1.default.randomUUID();
            database_1.default.prepare('INSERT INTO granjas (id, nombre, ubicacion) VALUES (?, ?, ?)').run(nuevaGranjaId, 'Granja Principal', 'Sede Central');
            granjaPrincipal = { id: nuevaGranjaId, nombre: 'Granja Principal' };
            console.log('✅ Granja inicial registrada: Granja Principal');
        }
        const conteo = database_1.default.prepare('SELECT COUNT(*) AS total FROM usuarios').get();
        if (conteo.total === 0) {
            const passwordHash = bcryptjs_1.default.hashSync('123456', 10);
            const insert = database_1.default.prepare(`
        INSERT INTO usuarios (id, nombre, usuario, password_hash, rol, granja_id)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
            insert.run(node_crypto_1.default.randomUUID(), 'Administrador General', 'admin', passwordHash, 'ADMIN', granjaPrincipal.id);
            insert.run(node_crypto_1.default.randomUUID(), 'Operario de Granja', 'usuario', passwordHash, 'USUARIO', granjaPrincipal.id);
            insert.run(node_crypto_1.default.randomUUID(), 'Gerencia Visualizador', 'visualizador', passwordHash, 'VISUALIZADOR', granjaPrincipal.id);
            console.log('✅ 3 usuarios de prueba creados y asignados a Granja Principal (clave: 123456)');
        }
        else {
            database_1.default.prepare('UPDATE usuarios SET granja_id = ? WHERE granja_id IS NULL').run(granjaPrincipal.id);
        }
    },
};
