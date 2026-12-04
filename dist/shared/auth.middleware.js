"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.JWT_SECRET = void 0;
exports.verificarRol = verificarRol;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const auth_model_1 = require("../modules/auth/auth.model");
exports.JWT_SECRET = process.env.JWT_SECRET || 'pig_data_clave_secreta_2026';
// Middleware reutilizable: verifica token, sincroniza el usuario con la BD activa y valida rol
function verificarRol(rolesPermitidos) {
    return (req, res, next) => {
        const authHeader = req.headers.authorization;
        let token;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.split(' ')[1];
        }
        else if (typeof req.query.token === 'string' && req.query.token) {
            token = req.query.token;
        }
        if (!token) {
            res.status(401).json({ ok: false, error: 'Debes iniciar sesión primero' });
            return;
        }
        try {
            const payload = jsonwebtoken_1.default.verify(token, exports.JWT_SECRET);
            // Sincronizamos con la BD activa (por si se cambió de archivo .db sin cerrar sesión en el navegador)
            const usuarioEnBd = auth_model_1.AuthModel.buscarPorId(payload.id) || auth_model_1.AuthModel.buscarPorUsuario(payload.usuario);
            if (!usuarioEnBd) {
                res.status(401).json({ ok: false, error: 'Tu usuario no existe en la base de datos actual. Inicia sesión nuevamente.' });
                return;
            }
            if (!rolesPermitidos.includes(usuarioEnBd.rol)) {
                res.status(403).json({
                    ok: false,
                    error: `Acceso denegado: el rol ${usuarioEnBd.rol} no tiene permiso para esta acción`,
                });
                return;
            }
            req.usuario = {
                id: usuarioEnBd.id,
                nombre: usuarioEnBd.nombre,
                usuario: usuarioEnBd.usuario,
                rol: usuarioEnBd.rol,
                granja_id: usuarioEnBd.granja_id,
            };
            next();
        }
        catch {
            res.status(401).json({ ok: false, error: 'Sesión expirada o inválida' });
        }
    };
}
