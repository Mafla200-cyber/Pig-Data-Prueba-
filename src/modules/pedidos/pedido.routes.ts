import { Router } from 'express';
import { PedidoController } from './pedido.controller';
import { verificarPermiso } from '../../shared/auth.middleware';

const router = Router();

router.get(
  '/granja/:granjaId',
  verificarPermiso(['ver_alimentos', 'crear_pedidos', 'confirmar_pedidos']),
  PedidoController.listarPorGranja
);
router.post('/', verificarPermiso('crear_pedidos'), PedidoController.crearPedido);
router.patch('/:id/confirmar', verificarPermiso('confirmar_pedidos'), PedidoController.confirmarRecepcion);

export default router;
