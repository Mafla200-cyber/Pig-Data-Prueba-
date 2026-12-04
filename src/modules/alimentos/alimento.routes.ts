import { Router } from 'express';
import { AlimentoController } from './alimento.controller';
import { verificarPermiso } from '../../shared/auth.middleware';

const router = Router();

router.get(
  '/granja/:granjaId',
  verificarPermiso(['ver_alimentos', 'guardar_alimentos', 'crear_pedidos', 'confirmar_pedidos']),
  AlimentoController.listarPorGranja
);
router.post('/', verificarPermiso('guardar_alimentos'), AlimentoController.guardarAlimento);

export default router;
