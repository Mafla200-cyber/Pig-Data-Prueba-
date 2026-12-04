"use strict";
//auth es un modulo de control de permisos
//define las direcciones a las que el cliente puede contactar y responde con un codigo de estado 
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_controller_1 = require("./auth.controller");
const auth_middleware_1 = require("../../shared/auth.middleware");
const router = (0, express_1.Router)();
// Ruta pública para iniciar sesión
router.post('/login', auth_controller_1.AuthController.login);
// Rutas protegidas: SOLO el ADMIN puede listar y crear usuarios
router.get('/usuarios', (0, auth_middleware_1.verificarRol)(['ADMIN']), auth_controller_1.AuthController.listarUsuarios);
router.post('/usuarios', (0, auth_middleware_1.verificarRol)(['ADMIN']), auth_controller_1.AuthController.crearUsuario);
exports.default = router;
