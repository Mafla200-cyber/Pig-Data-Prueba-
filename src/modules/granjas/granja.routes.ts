import { Router } from 'express';
import { GranjaController } from './granja.controller';
import { verificarAutenticacion, verificarPermiso } from '../../shared/auth.middleware';

const router = Router();

router.get('/', verificarAutenticacion(), GranjaController.listarGranjas);
router.post('/', verificarPermiso('gestionar_granjas'), GranjaController.crearGranja);
router.put('/:id/dias-pedido', verificarPermiso('gestionar_granjas'), GranjaController.actualizarDiasPedido);

export default router;
