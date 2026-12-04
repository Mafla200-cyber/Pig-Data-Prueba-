import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import {
  AuthModel,
  NOMBRES_PERMISOS,
  PermisoUsuario,
  RolUsuario,
  Usuario,
} from '../modules/auth/auth.model';

export const JWT_SECRET = process.env.JWT_SECRET || 'pig_data_clave_secreta_2026';

export interface TokenPayload {
  id: string;
  nombre: string;
  usuario: string;
  rol: RolUsuario;
  granja_id: string | null;
  permisos: PermisoUsuario[];
}

export interface AuthRequest extends Request {
  usuario?: TokenPayload;
}

export function tienePermiso(
  usuario: { permisos?: PermisoUsuario[] } | undefined,
  permiso: PermisoUsuario
): boolean {
  if (!usuario || !Array.isArray(usuario.permisos)) return false;
  return usuario.permisos.includes(permiso);
}

function extraerYValidarUsuario(req: Request, res: Response): Usuario | null {
  const authHeader = req.headers.authorization;
  let token: string | undefined;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  } else if (typeof req.query.token === 'string' && req.query.token) {
    token = req.query.token;
  }

  if (!token) {
    res.status(401).json({ ok: false, error: 'Debes iniciar sesión primero' });
    return null;
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET) as TokenPayload;
    const usuarioEnBd = AuthModel.buscarPorId(payload.id) || AuthModel.buscarPorUsuario(payload.usuario);

    if (!usuarioEnBd) {
      res.status(401).json({
        ok: false,
        error: 'Tu cuenta está inactiva o ya no existe en la base de datos actual. Inicia sesión nuevamente.',
      });
      return null;
    }

    return usuarioEnBd;
  } catch {
    res.status(401).json({ ok: false, error: 'Sesión expirada o inválida' });
    return null;
  }
}

// Middleware: verifica sesión activa y carga permisos en vivo desde SQLite
export function verificarAutenticacion() {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const usuarioEnBd = extraerYValidarUsuario(req, res);
    if (!usuarioEnBd) return;

    req.usuario = {
      id: usuarioEnBd.id,
      nombre: usuarioEnBd.nombre,
      usuario: usuarioEnBd.usuario,
      rol: usuarioEnBd.rol,
      granja_id: usuarioEnBd.granja_id,
      permisos: usuarioEnBd.permisos,
    };
    next();
  };
}

// Middleware granular: verifica que el usuario tenga al menos uno de los permisos requeridos
export function verificarPermiso(permisosRequeridos: PermisoUsuario | PermisoUsuario[]) {
  const listaRequeridos = Array.isArray(permisosRequeridos) ? permisosRequeridos : [permisosRequeridos];

  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const usuarioEnBd = extraerYValidarUsuario(req, res);
    if (!usuarioEnBd) return;

    const autorizado = listaRequeridos.some((perm) => usuarioEnBd.permisos.includes(perm));
    if (!autorizado) {
      const nombres = listaRequeridos.map((p) => NOMBRES_PERMISOS[p] || p).join(' / ');
      res.status(403).json({
        ok: false,
        error: `Acceso denegado: tu usuario no tiene habilitado el permiso "${nombres}"`,
      });
      return;
    }

    req.usuario = {
      id: usuarioEnBd.id,
      nombre: usuarioEnBd.nombre,
      usuario: usuarioEnBd.usuario,
      rol: usuarioEnBd.rol,
      granja_id: usuarioEnBd.granja_id,
      permisos: usuarioEnBd.permisos,
    };
    next();
  };
}

// Middleware compatible por rol
export function verificarRol(rolesPermitidos: RolUsuario[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const usuarioEnBd = extraerYValidarUsuario(req, res);
    if (!usuarioEnBd) return;

    if (!rolesPermitidos.includes(usuarioEnBd.rol)) {
      res.status(403).json({
        ok: false,
        error: `Acceso denegado: el rol ${usuarioEnBd.rol} no tiene permiso para esta acción`,
      });
      return;
    }

    req.usuario = {
      id: usuarioEnBd.id,
      nombre: usuarioEnBd.nombre,
      usuario: usuarioEnBd.usuario,
      rol: usuarioEnBd.rol,
      granja_id: usuarioEnBd.granja_id,
      permisos: usuarioEnBd.permisos,
    };
    next();
  };
}
