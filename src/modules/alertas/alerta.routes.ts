import { Router } from 'express';
import { AlertaController } from './alerta.controller';
import { verificarPermiso } from '../../shared/auth.middleware';

const router = Router();

router.get('/stream', verificarPermiso('ver_alertas'), AlertaController.stream);
router.get('/', verificarPermiso('ver_alertas'), AlertaController.listar);
router.patch('/leer-todas', verificarPermiso('ver_alertas'), AlertaController.marcarTodasLeidas);
router.patch('/:id/leer', verificarPermiso('ver_alertas'), AlertaController.marcarLeida);

export default router;
