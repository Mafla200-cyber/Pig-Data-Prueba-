import { Router } from 'express';
import { CerdoController } from './cerdo.controller';
import { verificarPermiso } from '../../shared/auth.middleware';

const router = Router();

// Consultar métricas (población, tasa de mortalidad) e historial de una granja
router.get('/granja/:granjaId', verificarPermiso(['ver_cerdos', 'registrar_movimientos']), CerdoController.obtenerDatosGranja);

// Registrar entrada, salida o muerte de cerdos
router.post('/movimientos', verificarPermiso('registrar_movimientos'), CerdoController.registrarMovimiento);

export default router;
