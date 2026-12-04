import { Response } from 'express';
import { CerdoModel, TipoMovimiento } from './cerdo.model';
import { GranjaModel } from '../granjas/granja.model';
import { AuthRequest, tienePermiso } from '../../shared/auth.middleware';

export const CerdoController = {
  // GET /api/cerdos/granja/:granjaId
  obtenerDatosGranja(req: AuthRequest, res: Response): void {
    const user = req.usuario;
    let granjaId = String(req.params.granjaId || '');

    if (!user) {
      res.status(401).json({ ok: false, error: 'No autenticado' });
      return;
    }

    if (!tienePermiso(user, 'cambiar_granja') && user.granja_id) {
      granjaId = user.granja_id;
    }

    let resumen = CerdoModel.obtenerResumenGranja(granjaId);

    // Si el navegador tenía guardado un granjaId de otra base de datos anterior, tomamos la primera granja válida de la BD actual
    if (!resumen) {
      const fallbackId = user.granja_id || GranjaModel.listarTodasConResumen()[0]?.granja_id;
      if (fallbackId) {
        granjaId = fallbackId;
        resumen = CerdoModel.obtenerResumenGranja(granjaId);
      }
    }

    if (!resumen) {
      res.status(404).json({ ok: false, error: 'Granja no encontrada' });
      return;
    }

    const movimientos = CerdoModel.listarMovimientosPorGranja(granjaId);
    res.json({
      ok: true,
      resumen,
      movimientos,
    });
  },

  // POST /api/cerdos/movimientos (Solo ADMIN y USUARIO)
  registrarMovimiento(req: AuthRequest, res: Response): void {
    try {
      const user = req.usuario;
      if (!user) {
        res.status(401).json({ ok: false, error: 'No autenticado' });
        return;
      }

      const { granja_id, tipo, cantidad, observacion, sync_id } = req.body;
      const puedeCambiarGranja = tienePermiso(user, 'cambiar_granja');
      let granjaDestino = puedeCambiarGranja
        ? String(granja_id || user.granja_id || '')
        : String(user.granja_id || '');

      // Si el ID de granja enviado pertenecía a la BD anterior, resolvemos la granja activa real de la BD actual
      let resumenActual = granjaDestino ? CerdoModel.obtenerResumenGranja(granjaDestino) : undefined;
      if (!resumenActual) {
        const fallbackId = user.granja_id || GranjaModel.listarTodasConResumen()[0]?.granja_id;
        if (fallbackId) {
          granjaDestino = fallbackId;
          resumenActual = CerdoModel.obtenerResumenGranja(granjaDestino);
        }
      }

      if (!granjaDestino || !resumenActual) {
        res.status(404).json({ ok: false, error: 'La granja seleccionada no existe en la base de datos actual' });
        return;
      }

      if (!puedeCambiarGranja && granjaDestino !== user.granja_id) {
        res.status(403).json({ ok: false, error: 'Solo puedes registrar movimientos en tu granja asignada' });
        return;
      }

      const tiposValidos: TipoMovimiento[] = ['ENTRADA', 'SALIDA', 'MORTALIDAD'];
      if (!tiposValidos.includes(tipo)) {
        res.status(400).json({ ok: false, error: 'Tipo de movimiento inválido (ENTRADA, SALIDA o MORTALIDAD)' });
        return;
      }

      const cantidadNum = Number(cantidad);
      if (!Number.isInteger(cantidadNum) || cantidadNum <= 0) {
        res.status(400).json({ ok: false, error: 'La cantidad de cerdos debe ser un número entero mayor a 0' });
        return;
      }

      if ((tipo === 'SALIDA' || tipo === 'MORTALIDAD') && cantidadNum > resumenActual.poblacion_actual) {
        res.status(400).json({
          ok: false,
          error: `No puedes registrar una ${tipo.toLowerCase()} de ${cantidadNum} cerdos porque la población actual de la granja es de ${resumenActual.poblacion_actual}.`,
        });
        return;
      }

      const movimiento = CerdoModel.registrarMovimiento(
        granjaDestino,
        user.id,
        tipo as TipoMovimiento,
        cantidadNum,
        observacion ? String(observacion).trim() : '',
        sync_id ? String(sync_id) : undefined
      );

      const resumenActualizado = CerdoModel.obtenerResumenGranja(granjaDestino);

      res.status(201).json({
        ok: true,
        mensaje: `${tipo} de ${cantidadNum} cerdo(s) registrada correctamente`,
        movimiento,
        resumen: resumenActualizado,
      });
    } catch (err: any) {
      res.status(400).json({
        ok: false,
        error: err?.message || 'Error al guardar el movimiento en la base de datos',
      });
    }
  },
};
