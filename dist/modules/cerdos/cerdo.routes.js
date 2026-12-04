"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const cerdo_controller_1 = require("./cerdo.controller");
const auth_middleware_1 = require("../../shared/auth.middleware");
const router = (0, express_1.Router)();
// Consultar métricas (población, tasa de mortalidad) e historial de una granja (los 3 roles)
router.get('/granja/:granjaId', (0, auth_middleware_1.verificarRol)(['ADMIN', 'USUARIO', 'VISUALIZADOR']), cerdo_controller_1.CerdoController.obtenerDatosGranja);
// Registrar entrada, salida o muerte de cerdos (Solo ADMIN y USUARIO; el VISUALIZADOR es solo lectura)
router.post('/movimientos', (0, auth_middleware_1.verificarRol)(['ADMIN', 'USUARIO']), cerdo_controller_1.CerdoController.registrarMovimiento);
exports.default = router;
