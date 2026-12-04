// auth es el módulo de control de usuarios, roles y permisos granulares
// envía y consulta los datos en la base de datos SQLite

import db from '../../config/database';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

export type RolUsuario = 'ADMIN' | 'USUARIO' | 'VISUALIZADOR';

export const PERMISOS_VALIDOS = [
  'ver_cerdos',
  'registrar_movimientos',
  'ver_alimentos',
  'guardar_alimentos',
  'crear_pedidos',
  'confirmar_pedidos',
  'cambiar_granja',
  'gestionar_granjas',
  'gestionar_usuarios',
  'ver_alertas',
] as const;

export type PermisoUsuario = (typeof PERMISOS_VALIDOS)[number];

export const PERMISOS_POR_ROL: Record<RolUsuario, PermisoUsuario[]> = {
  ADMIN: [...PERMISOS_VALIDOS],
  USUARIO: [
    'ver_cerdos',
    'registrar_movimientos',
    'ver_alimentos',
    'guardar_alimentos',
    'crear_pedidos',
    'confirmar_pedidos',
  ],
  VISUALIZADOR: ['ver_cerdos', 'ver_alimentos'],
};

export const NOMBRES_PERMISOS: Record<PermisoUsuario, string> = {
  ver_cerdos: 'Ver Control Porcino',
  registrar_movimientos: 'Registrar Movimientos de Cerdos',
  ver_alimentos: 'Ver Alimentos y Pedidos',
  guardar_alimentos: 'Guardar Alimentos en Bodega',
  crear_pedidos: 'Solicitar Pedidos de Alimento',
  confirmar_pedidos: 'Confirmar Llegada de Pedidos',
  cambiar_granja: 'Cambiar y Consultar Todas las Granjas',
  gestionar_granjas: 'Crear Granjas y Parametrizar Días',
  gestionar_usuarios: 'Gestionar Usuarios y Permisos',
  ver_alertas: 'Acceder al Centro de Alertas',
};

export function normalizarPermisos(raw: unknown, rolFallback: RolUsuario): PermisoUsuario[] {
  if (raw === null || raw === undefined || raw === '') {
    return [...(PERMISOS_POR_ROL[rolFallback] || PERMISOS_POR_ROL.VISUALIZADOR)];
  }

  let lista: unknown[] | null = null;
  if (Array.isArray(raw)) {
    lista = raw;
  } else if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        lista = parsed;
      }
    } catch {
      lista = raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }

  if (!lista) {
    return [...(PERMISOS_POR_ROL[rolFallback] || PERMISOS_POR_ROL.VISUALIZADOR)];
  }

  const setValidos = new Set<string>(PERMISOS_VALIDOS);
  const limpios: PermisoUsuario[] = [];
  for (const item of lista) {
    const clave = String(item).trim();
    if (setValidos.has(clave) && !limpios.includes(clave as PermisoUsuario)) {
      limpios.push(clave as PermisoUsuario);
    }
  }

  return limpios;
}

interface UsuarioRow {
  id: string;
  nombre: string;
  usuario: string;
  password_hash?: string;
  rol: RolUsuario;
  granja_id: string | null;
  granja_nombre?: string;
  permisos?: string | null;
  activo: number;
  creado_en: string;
  actualizado_en?: string;
}

export interface Usuario {
  id: string;
  nombre: string;
  usuario: string;
  password_hash: string;
  rol: RolUsuario;
  granja_id: string | null;
  granja_nombre?: string;
  permisos: PermisoUsuario[];
  activo: number;
  creado_en: string;
}

export interface UsuarioPublico {
  id: string;
  nombre: string;
  usuario: string;
  rol: RolUsuario;
  granja_id: string | null;
  granja_nombre?: string;
  permisos: PermisoUsuario[];
  activo: number;
  creado_en: string;
}

function mapearUsuarioCompleto(row: UsuarioRow | undefined): Usuario | undefined {
  if (!row) return undefined;
  return {
    id: row.id,
    nombre: row.nombre,
    usuario: row.usuario,
    password_hash: row.password_hash || '',
    rol: row.rol,
    granja_id: row.granja_id,
    granja_nombre: row.granja_nombre,
    permisos: normalizarPermisos(row.permisos, row.rol),
    activo: row.activo,
    creado_en: row.creado_en,
  };
}

function mapearUsuarioPublico(row: UsuarioRow): UsuarioPublico {
  return {
    id: row.id,
    nombre: row.nombre,
    usuario: row.usuario,
    rol: row.rol,
    granja_id: row.granja_id,
    granja_nombre: row.granja_nombre,
    permisos: normalizarPermisos(row.permisos, row.rol),
    activo: row.activo,
    creado_en: row.creado_en,
  };
}

export const AuthModel = {
  // Busca un usuario activo por su ID en la BD actual
  buscarPorId(id: string): Usuario | undefined {
    const stmt = db.prepare(`
      SELECT u.*, g.nombre AS granja_nombre
      FROM usuarios u
      LEFT JOIN granjas g ON g.id = u.granja_id
      WHERE u.id = ? AND u.activo = 1
    `);
    return mapearUsuarioCompleto(stmt.get(id) as UsuarioRow | undefined);
  },

  // Busca cualquier usuario por ID (incluyendo inactivos, para edición administrativa)
  buscarPorIdSinFiltro(id: string): Usuario | undefined {
    const stmt = db.prepare(`
      SELECT u.*, g.nombre AS granja_nombre
      FROM usuarios u
      LEFT JOIN granjas g ON g.id = u.granja_id
      WHERE u.id = ?
    `);
    return mapearUsuarioCompleto(stmt.get(id) as UsuarioRow | undefined);
  },

  // Busca un usuario activo por su username junto con el nombre de su granja
  buscarPorUsuario(usuario: string): Usuario | undefined {
    const stmt = db.prepare(`
      SELECT u.*, g.nombre AS granja_nombre
      FROM usuarios u
      LEFT JOIN granjas g ON g.id = u.granja_id
      WHERE u.usuario = ? AND u.activo = 1
    `);
    return mapearUsuarioCompleto(stmt.get(usuario) as UsuarioRow | undefined);
  },

  // Busca un usuario por su username sin filtrar por estado activo (para login/validación de duplicados)
  buscarPorUsuarioSinFiltro(usuario: string): Usuario | undefined {
    const stmt = db.prepare(`
      SELECT u.*, g.nombre AS granja_nombre
      FROM usuarios u
      LEFT JOIN granjas g ON g.id = u.granja_id
      WHERE u.usuario = ?
    `);
    return mapearUsuarioCompleto(stmt.get(usuario) as UsuarioRow | undefined);
  },

  // Lista todos los usuarios o filtrados por granja_id
  listarPorGranja(granjaId?: string): UsuarioPublico[] {
    if (granjaId && granjaId !== 'TODAS') {
      const stmt = db.prepare(`
        SELECT u.id, u.nombre, u.usuario, u.rol, u.granja_id, g.nombre AS granja_nombre, u.permisos, u.activo, u.creado_en
        FROM usuarios u
        LEFT JOIN granjas g ON g.id = u.granja_id
        WHERE u.granja_id = ?
        ORDER BY u.creado_en ASC
      `);
      return (stmt.all(granjaId) as UsuarioRow[]).map(mapearUsuarioPublico);
    }

    const stmt = db.prepare(`
      SELECT u.id, u.nombre, u.usuario, u.rol, u.granja_id, g.nombre AS granja_nombre, u.permisos, u.activo, u.creado_en
      FROM usuarios u
      LEFT JOIN granjas g ON g.id = u.granja_id
      ORDER BY u.creado_en ASC
    `);
    return (stmt.all() as UsuarioRow[]).map(mapearUsuarioPublico);
  },

  // Cuenta cuántos usuarios activos tienen el permiso 'gestionar_usuarios' (excluyendo opcionalmente un ID)
  contarGestoresUsuariosActivos(excluirUsuarioId?: string): number {
    const todos = this.listarPorGranja();
    return todos.filter(
      (u) => u.activo === 1 && u.id !== excluirUsuarioId && u.permisos.includes('gestionar_usuarios')
    ).length;
  },

  // Crear un nuevo usuario asignado a una granja con sus permisos específicos
  crearUsuario(
    nombre: string,
    usuario: string,
    passwordHash: string,
    rol: RolUsuario,
    granjaId: string,
    permisos?: PermisoUsuario[]
  ): UsuarioPublico {
    const id = crypto.randomUUID();
    const permisosFinales =
      permisos !== undefined ? normalizarPermisos(permisos, rol) : [...PERMISOS_POR_ROL[rol]];

    const stmt = db.prepare(`
      INSERT INTO usuarios (id, nombre, usuario, password_hash, rol, granja_id, permisos)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, nombre, usuario, passwordHash, rol, granjaId, JSON.stringify(permisosFinales));

    const creado = this.buscarPorIdSinFiltro(id)!;
    return {
      id: creado.id,
      nombre: creado.nombre,
      usuario: creado.usuario,
      rol: creado.rol,
      granja_id: creado.granja_id,
      granja_nombre: creado.granja_nombre,
      permisos: creado.permisos,
      activo: creado.activo,
      creado_en: creado.creado_en,
    };
  },

  // Actualizar datos generales, rol, sede, estado, contraseña opcional y permisos específicos de un usuario
  actualizarUsuario(
    id: string,
    datos: {
      nombre: string;
      rol: RolUsuario;
      granja_id: string | null;
      activo: number;
      permisos: PermisoUsuario[];
      password_hash?: string;
    }
  ): UsuarioPublico | undefined {
    const permisosLimpios = normalizarPermisos(datos.permisos, datos.rol);

    if (datos.password_hash) {
      db.prepare(`
        UPDATE usuarios
        SET nombre = ?,
            rol = ?,
            granja_id = ?,
            activo = ?,
            permisos = ?,
            password_hash = ?,
            actualizado_en = datetime('now', 'localtime')
        WHERE id = ?
      `).run(
        datos.nombre,
        datos.rol,
        datos.granja_id,
        datos.activo ? 1 : 0,
        JSON.stringify(permisosLimpios),
        datos.password_hash,
        id
      );
    } else {
      db.prepare(`
        UPDATE usuarios
        SET nombre = ?,
            rol = ?,
            granja_id = ?,
            activo = ?,
            permisos = ?,
            actualizado_en = datetime('now', 'localtime')
        WHERE id = ?
      `).run(
        datos.nombre,
        datos.rol,
        datos.granja_id,
        datos.activo ? 1 : 0,
        JSON.stringify(permisosLimpios),
        id
      );
    }

    const actualizado = this.buscarPorIdSinFiltro(id);
    if (!actualizado) return undefined;

    return {
      id: actualizado.id,
      nombre: actualizado.nombre,
      usuario: actualizado.usuario,
      rol: actualizado.rol,
      granja_id: actualizado.granja_id,
      granja_nombre: actualizado.granja_nombre,
      permisos: actualizado.permisos,
      activo: actualizado.activo,
      creado_en: actualizado.creado_en,
    };
  },

  // Crea la primera granja ("Granja Principal") y los 3 usuarios iniciales vinculados a ella
  sembrarDatosIniciales(): void {
    let granjaPrincipal = db
      .prepare('SELECT id, nombre FROM granjas WHERE eliminado_en IS NULL ORDER BY creado_en ASC LIMIT 1')
      .get() as { id: string; nombre: string } | undefined;

    if (!granjaPrincipal) {
      const nuevaGranjaId = crypto.randomUUID();
      db.prepare('INSERT INTO granjas (id, nombre, ubicacion) VALUES (?, ?, ?)').run(
        nuevaGranjaId,
        'Granja Principal',
        'Sede Central'
      );
      granjaPrincipal = { id: nuevaGranjaId, nombre: 'Granja Principal' };
      console.log('✅ Granja inicial registrada: Granja Principal');
    }

    const conteo = db.prepare('SELECT COUNT(*) AS total FROM usuarios').get() as { total: number };
    if (conteo.total === 0) {
      const passwordHash = bcrypt.hashSync('123456', 10);
      const insert = db.prepare(`
        INSERT INTO usuarios (id, nombre, usuario, password_hash, rol, granja_id, permisos)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);

      insert.run(
        crypto.randomUUID(),
        'Administrador General',
        'admin',
        passwordHash,
        'ADMIN',
        granjaPrincipal.id,
        JSON.stringify(PERMISOS_POR_ROL.ADMIN)
      );
      insert.run(
        crypto.randomUUID(),
        'Operario de Granja',
        'usuario',
        passwordHash,
        'USUARIO',
        granjaPrincipal.id,
        JSON.stringify(PERMISOS_POR_ROL.USUARIO)
      );
      insert.run(
        crypto.randomUUID(),
        'Gerencia Visualizador',
        'visualizador',
        passwordHash,
        'VISUALIZADOR',
        granjaPrincipal.id,
        JSON.stringify(PERMISOS_POR_ROL.VISUALIZADOR)
      );

      console.log('✅ 3 usuarios de prueba creados y asignados a Granja Principal (clave: 123456)');
    } else {
      db.prepare('UPDATE usuarios SET granja_id = ? WHERE granja_id IS NULL').run(granjaPrincipal.id);
    }
  },
};
