// auth es el módulo de control de usuarios, roles y permisos granulares
// controller recibe los datos que envía el cliente y los valida

import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {
  AuthModel,
  normalizarPermisos,
  PERMISOS_POR_ROL,
  PermisoUsuario,
  RolUsuario,
} from './auth.model';
import { GranjaModel } from '../granjas/granja.model';
import { AuthRequest, JWT_SECRET } from '../../shared/auth.middleware';

export const AuthController = {
  // POST /api/auth/login
  login(req: Request, res: Response): void {
    const { usuario, password } = req.body;

    if (!usuario || !password) {
      res.status(400).json({ ok: false, error: 'Ingresa tu usuario y contraseña' });
      return;
    }

    const userEncontrado = AuthModel.buscarPorUsuarioSinFiltro(String(usuario).trim());

    if (!userEncontrado || !bcrypt.compareSync(String(password), userEncontrado.password_hash)) {
      res.status(401).json({ ok: false, error: 'Usuario o contraseña incorrectos' });
      return;
    }

    if (!userEncontrado.activo) {
      res.status(403).json({
        ok: false,
        error: 'Tu cuenta se encuentra inactiva. Solicita activación al Administrador.',
      });
      return;
    }

    const token = jwt.sign(
      {
        id: userEncontrado.id,
        nombre: userEncontrado.nombre,
        usuario: userEncontrado.usuario,
        rol: userEncontrado.rol,
        granja_id: userEncontrado.granja_id,
        permisos: userEncontrado.permisos,
      },
      JWT_SECRET,
      { expiresIn: '12h' }
    );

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
        permisos: userEncontrado.permisos,
      },
    });
  },

  // GET /api/auth/me (Sincroniza el perfil y los permisos actuales del usuario conectado)
  obtenerPerfilActual(req: AuthRequest, res: Response): void {
    if (!req.usuario) {
      res.status(401).json({ ok: false, error: 'No autenticado' });
      return;
    }

    const actual = AuthModel.buscarPorId(req.usuario.id);
    if (!actual) {
      res.status(401).json({ ok: false, error: 'Usuario no encontrado o inactivo' });
      return;
    }

    res.json({
      ok: true,
      usuario: {
        id: actual.id,
        nombre: actual.nombre,
        usuario: actual.usuario,
        rol: actual.rol,
        granja_id: actual.granja_id,
        granja_nombre: actual.granja_nombre,
        permisos: actual.permisos,
      },
      permisos_por_rol: PERMISOS_POR_ROL,
    });
  },

  // GET /api/auth/usuarios?granja_id=... (Si no se envía granja_id o es TODAS, devuelve TODOS los usuarios del sistema)
  listarUsuarios(req: Request, res: Response): void {
    const granjaId = req.query.granja_id ? String(req.query.granja_id) : undefined;
    const usuarios = AuthModel.listarPorGranja(granjaId);
    res.json({
      ok: true,
      usuarios,
      permisos_por_rol: PERMISOS_POR_ROL,
    });
  },

  // POST /api/auth/usuarios
  crearUsuario(req: Request, res: Response): void {
    const { nombre, usuario, password, rol, granja_id, permisos } = req.body;

    if (!nombre || !usuario || !password || !rol || !granja_id) {
      res.status(400).json({ ok: false, error: 'Todos los campos y la granja son obligatorios' });
      return;
    }

    const rolesValidos: RolUsuario[] = ['ADMIN', 'USUARIO', 'VISUALIZADOR'];
    if (!rolesValidos.includes(rol)) {
      res.status(400).json({ ok: false, error: 'El rol seleccionado no es válido' });
      return;
    }

    const granjaExiste = GranjaModel.obtenerResumenPorId(String(granja_id));
    if (!granjaExiste) {
      res.status(404).json({ ok: false, error: 'La granja seleccionada no existe' });
      return;
    }

    const existente = AuthModel.buscarPorUsuarioSinFiltro(String(usuario).trim());
    if (existente) {
      res.status(409).json({ ok: false, error: 'Ese nombre de usuario ya está registrado' });
      return;
    }

    const permisosIniciales: PermisoUsuario[] | undefined = Array.isArray(permisos)
      ? normalizarPermisos(permisos, rol as RolUsuario)
      : undefined;

    const passwordHash = bcrypt.hashSync(String(password), 10);
    const nuevo = AuthModel.crearUsuario(
      String(nombre).trim(),
      String(usuario).trim(),
      passwordHash,
      rol as RolUsuario,
      String(granja_id),
      permisosIniciales
    );

    res.status(201).json({ ok: true, mensaje: 'Usuario creado con éxito', usuario: nuevo });
  },

  // PUT /api/auth/usuarios/:id (Editar datos, rol, sede, estado, clave opcional y permisos específicos de cualquier usuario)
  actualizarUsuario(req: AuthRequest, res: Response): void {
    const idObjetivo = String(req.params.id || '');
    const usuarioObjetivo = AuthModel.buscarPorIdSinFiltro(idObjetivo);

    if (!usuarioObjetivo) {
      res.status(404).json({ ok: false, error: 'El usuario que intentas editar no existe' });
      return;
    }

    const { nombre, rol, granja_id, activo, permisos, password } = req.body;

    const nombreFinal = nombre !== undefined ? String(nombre).trim() : usuarioObjetivo.nombre;
    if (!nombreFinal) {
      res.status(400).json({ ok: false, error: 'El nombre del usuario no puede quedar vacío' });
      return;
    }

    const rolesValidos: RolUsuario[] = ['ADMIN', 'USUARIO', 'VISUALIZADOR'];
    const rolFinal: RolUsuario =
      rol !== undefined && rolesValidos.includes(rol) ? (rol as RolUsuario) : usuarioObjetivo.rol;

    const granjaFinal = granja_id !== undefined ? String(granja_id) : usuarioObjetivo.granja_id;
    if (granjaFinal) {
      const granjaExiste = GranjaModel.obtenerResumenPorId(granjaFinal);
      if (!granjaExiste) {
        res.status(404).json({ ok: false, error: 'La granja seleccionada no existe' });
        return;
      }
    }

    const activoFinal = activo !== undefined ? (Number(activo) ? 1 : 0) : usuarioObjetivo.activo;
    const permisosFinales =
      permisos !== undefined
        ? normalizarPermisos(permisos, rolFinal)
        : usuarioObjetivo.permisos;

    // Protección: evitar que el administrador en sesión se desactive o se quite su propio permiso de gestión de usuarios
    if (req.usuario && req.usuario.id === idObjetivo) {
      if (activoFinal === 0) {
        res.status(400).json({
          ok: false,
          error: 'No puedes desactivar tu propio usuario mientras tienes la sesión abierta.',
        });
        return;
      }
      if (!permisosFinales.includes('gestionar_usuarios')) {
        res.status(400).json({
          ok: false,
          error: 'No puedes quitarte a ti mismo el permiso de "Gestionar Usuarios y Permisos" para evitar bloquearte.',
        });
        return;
      }
    }

    // Protección global: siempre debe quedar al menos 1 usuario activo capaz de gestionar usuarios
    if (activoFinal === 0 || !permisosFinales.includes('gestionar_usuarios')) {
      const otrosGestores = AuthModel.contarGestoresUsuariosActivos(idObjetivo);
      if (otrosGestores === 0) {
        res.status(400).json({
          ok: false,
          error: 'Debe permanecer al menos un usuario activo con permiso de "Gestionar Usuarios y Permisos" en el sistema.',
        });
        return;
      }
    }

    let passwordHashNuevo: string | undefined;
    if (password !== undefined && String(password).trim() !== '') {
      if (String(password).trim().length < 4) {
        res.status(400).json({ ok: false, error: 'La nueva contraseña debe tener al menos 4 caracteres' });
        return;
      }
      passwordHashNuevo = bcrypt.hashSync(String(password).trim(), 10);
    }

    const actualizado = AuthModel.actualizarUsuario(idObjetivo, {
      nombre: nombreFinal,
      rol: rolFinal,
      granja_id: granjaFinal,
      activo: activoFinal,
      permisos: permisosFinales,
      password_hash: passwordHashNuevo,
    });

    res.json({
      ok: true,
      mensaje: `Permisos y perfil de "${actualizado?.nombre}" (@${actualizado?.usuario}) actualizados correctamente`,
      usuario: actualizado,
    });
  },
};
