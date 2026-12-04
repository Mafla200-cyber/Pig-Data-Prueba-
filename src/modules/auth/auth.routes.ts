// auth es el módulo de control de usuarios y permisos granulares
// define los endpoints de sesión y administración de usuarios

import { Router } from 'express';
import { AuthController } from './auth.controller';
import { verificarAutenticacion, verificarPermiso } from '../../shared/auth.middleware';

const router = Router();

// Ruta pública para iniciar sesión
router.post('/login', AuthController.login);

// Consultar perfil y permisos vivos del usuario conectado
router.get('/me', verificarAutenticacion(), AuthController.obtenerPerfilActual);

// Rutas protegidas por el permiso específico 'gestionar_usuarios'
router.get('/usuarios', verificarPermiso('gestionar_usuarios'), AuthController.listarUsuarios);
router.post('/usuarios', verificarPermiso('gestionar_usuarios'), AuthController.crearUsuario);
router.put('/usuarios/:id', verificarPermiso('gestionar_usuarios'), AuthController.actualizarUsuario);

export default router;
