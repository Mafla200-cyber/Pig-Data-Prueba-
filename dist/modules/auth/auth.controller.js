"use strict";
//auth es un modulo de control de permisos
//controller recive los datos que envio el usuario y los valida 
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthController = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const auth_model_1 = require("./auth.model");
const auth_middleware_1 = require("../../shared/auth.middleware");
exports.AuthController = {
    // POST /api/auth/login
    login(req, res) {
        const { usuario, password } = req.body;
        if (!usuario || !password) {
            res.status(400).json({ ok: false, error: 'Ingresa tu usuario y contraseña' });
            return;
        }
        const userEncontrado = auth_model_1.AuthModel.buscarPorUsuario(String(usuario).trim());
        if (!userEncontrado || !bcryptjs_1.default.compareSync(String(password), userEncontrado.password_hash)) {
            res.status(401).json({ ok: false, error: 'Usuario o contraseña incorrectos' });
            return;
        }
        const token = jsonwebtoken_1.default.sign({
            id: userEncontrado.id,
            nombre: userEncontrado.nombre,
            usuario: userEncontrado.usuario,
            rol: userEncontrado.rol,
            granja_id: userEncontrado.granja_id,
        }, auth_middleware_1.JWT_SECRET, { expiresIn: '12h' });
        res.json({
            ok: true,
            token,
            usuario: {
                id: userEncontrado.id,
                nombre: userEncontrado.nombre,
                usuario: userEncontrado.usuario,
                rol: userEncontrado.rol,
                granja_id: userEncontrado.granja_id,
                granja_nombre: userEncontrado.granja_nombre,
            },
        });
    },
    // GET /api/auth/usuarios?granja_id=... (Solo para el ADMIN)
    listarUsuarios(req, res) {
        const granjaId = req.query.granja_id ? String(req.query.granja_id) : undefined;
        const usuarios = auth_model_1.AuthModel.listarPorGranja(granjaId);
        res.json({ ok: true, usuarios });
    },
    // POST /api/auth/usuarios (Solo para el ADMIN)
    crearUsuario(req, res) {
        const { nombre, usuario, password, rol, granja_id } = req.body;
        if (!nombre || !usuario || !password || !rol || !granja_id) {
            res.status(400).json({ ok: false, error: 'Todos los campos y la granja son obligatorios' });
            return;
        }
        const rolesValidos = ['ADMIN', 'USUARIO', 'VISUALIZADOR'];
        if (!rolesValidos.includes(rol)) {
            res.status(400).json({ ok: false, error: 'El rol seleccionado no es válido' });
            return;
        }
        const existente = auth_model_1.AuthModel.buscarPorUsuario(String(usuario).trim());
        if (existente) {
            res.status(409).json({ ok: false, error: 'Ese nombre de usuario ya está registrado' });
            return;
        }
        const passwordHash = bcryptjs_1.default.hashSync(String(password), 10);
        const nuevo = auth_model_1.AuthModel.crearUsuario(String(nombre).trim(), String(usuario).trim(), passwordHash, rol, String(granja_id));
        res.status(201).json({ ok: true, mensaje: 'Usuario creado con éxito', usuario: nuevo });
    },
};
