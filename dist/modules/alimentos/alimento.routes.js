"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const alimento_controller_1 = require("./alimento.controller");
const auth_middleware_1 = require("../../shared/auth.middleware");
const router = (0, express_1.Router)();
router.get('/granja/:granjaId', (0, auth_middleware_1.verificarRol)(['ADMIN', 'USUARIO', 'VISUALIZADOR']), alimento_controller_1.AlimentoController.listarPorGranja);
router.post('/', (0, auth_middleware_1.verificarRol)(['ADMIN', 'USUARIO']), alimento_controller_1.AlimentoController.guardarAlimento);
exports.default = router;
