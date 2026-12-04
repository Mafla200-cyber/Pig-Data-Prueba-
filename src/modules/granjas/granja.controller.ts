import { Response } from 'express';
import { DIAS_SEMANA, DiaSemana, GranjaModel, obtenerDiaSemanaActual } from './granja.model';
import { AuthRequest, tienePermiso } from '../../shared/auth.middleware';

export const GranjaController = {
  // GET /api/granjas
  listarGranjas(req: AuthRequest, res: Response): void {
    const user = req.usuario;
    if (!user) {
      res.status(401).json({ ok: false, error: 'No autenticado' });
      return;
    }

    const diaActual = obtenerDiaSemanaActual();

    if (
      tienePermiso(user, 'cambiar_granja') ||
      tienePermiso(user, 'gestionar_granjas') ||
      tienePermiso(user, 'gestionar_usuarios')
    ) {
      const granjas = GranjaModel.listarTodasConResumen();
      res.json({ ok: true, dia_actual: diaActual, granjas });
      return;
    }

    if (!user.granja_id) {
      res.json({ ok: true, dia_actual: diaActual, granjas: [] });
      return;
    }

    const miGranja = GranjaModel.obtenerResumenPorId(user.granja_id);
    res.json({ ok: true, dia_actual: diaActual, granjas: miGranja ? [miGranja] : [] });
  },

  // POST /api/granjas (Solo ADMIN)
  crearGranja(req: AuthRequest, res: Response): void {
    const { nombre, ubicacion, dias_pedido } = req.body;

    if (!nombre || !String(nombre).trim()) {
      res.status(400).json({ ok: false, error: 'El nombre de la granja es obligatorio' });
      return;
    }

    const nombreLimpio = String(nombre).trim();
    const ubicacionLimpia = ubicacion ? String(ubicacion).trim() : '';

    const existente = GranjaModel.buscarPorNombre(nombreLimpio);
    if (existente) {
      res.status(409).json({ ok: false, error: 'Ya existe una granja registrada con ese nombre' });
      return;
    }

    let diasTexto = 'LUNES,MARTES,MIERCOLES,JUEVES,VIERNES,SABADO,DOMINGO';
    if (Array.isArray(dias_pedido)) {
      const filtrados = dias_pedido
        .map((d) => String(d).toUpperCase().trim())
        .filter((d): d is DiaSemana => (DIAS_SEMANA as readonly string[]).includes(d));
      diasTexto = filtrados.join(',');
    }

    const nueva = GranjaModel.crearGranja(nombreLimpio, ubicacionLimpia, diasTexto);
    const resumen = GranjaModel.obtenerResumenPorId(nueva.id);

    res.status(201).json({
      ok: true,
      mensaje: 'Granja creada con éxito',
      granja: resumen || nueva,
    });
  },

  // PUT /api/granjas/:id/dias-pedido (Solo ADMIN: parametrizar días de Lunes a Domingo por granja)
  actualizarDiasPedido(req: AuthRequest, res: Response): void {
    const granjaId = String(req.params.id || '');
    const { dias } = req.body;

    if (!Array.isArray(dias)) {
      res.status(400).json({ ok: false, error: 'Debes enviar la lista de días habilitados' });
      return;
    }

    const existente = GranjaModel.obtenerResumenPorId(granjaId);
    if (!existente) {
      res.status(404).json({ ok: false, error: 'La granja especificada no existe' });
      return;
    }

    const diasValidos = dias
      .map((d) => String(d).toUpperCase().trim())
      .filter((d): d is DiaSemana => (DIAS_SEMANA as readonly string[]).includes(d));

    const actualizada = GranjaModel.actualizarDiasPedido(granjaId, diasValidos);

    res.json({
      ok: true,
      mensaje: `Días de pedido actualizados para ${existente.granja}`,
      granja: actualizada,
    });
  },
};
