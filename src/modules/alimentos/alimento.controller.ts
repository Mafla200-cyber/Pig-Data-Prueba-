import { Response } from 'express';
import { AlimentoModel } from './alimento.model';
import { GranjaModel } from '../granjas/granja.model';
import { AuthRequest, tienePermiso } from '../../shared/auth.middleware';

export const AlimentoController = {
  // GET /api/alimentos/granja/:granjaId
  listarPorGranja(req: AuthRequest, res: Response): void {
    const user = req.usuario;
    if (!user) {
      res.status(401).json({ ok: false, error: 'No autenticado' });
      return;
    }

    let granjaId = String(req.params.granjaId || '');
    if (!tienePermiso(user, 'cambiar_granja') && user.granja_id) {
      granjaId = user.granja_id;
    }

    let granja = GranjaModel.obtenerResumenPorId(granjaId);
    if (!granja) {
      const fallback = user.granja_id || GranjaModel.listarTodasConResumen()[0]?.granja_id;
      if (fallback) {
        granjaId = fallback;
        granja = GranjaModel.obtenerResumenPorId(granjaId);
      }
    }

    if (!granja) {
      res.status(404).json({ ok: false, error: 'Granja no encontrada' });
      return;
    }

    const alimentos = AlimentoModel.listarPorGranja(granjaId);
    res.json({
      ok: true,
      alimentos,
    });
  },

  // POST /api/alimentos (Guardar alimento o ingresar stock en la granja)
  guardarAlimento(req: AuthRequest, res: Response): void {
    const user = req.usuario;
    if (!user) {
      res.status(401).json({ ok: false, error: 'No autenticado' });
      return;
    }

    const { granja_id, nombre, presentacion, stock_inicial } = req.body;
    const puedeCambiarGranja = tienePermiso(user, 'cambiar_granja');
    let granjaDestino = puedeCambiarGranja
      ? String(granja_id || user.granja_id || '')
      : String(user.granja_id || '');

    let granja = granjaDestino ? GranjaModel.obtenerResumenPorId(granjaDestino) : undefined;
    if (!granja) {
      const fallback = user.granja_id || GranjaModel.listarTodasConResumen()[0]?.granja_id;
      if (fallback) {
        granjaDestino = fallback;
        granja = GranjaModel.obtenerResumenPorId(granjaDestino);
      }
    }

    if (!granja) {
      res.status(404).json({ ok: false, error: 'Granja no encontrada' });
      return;
    }

    if (!nombre || !String(nombre).trim()) {
      res.status(400).json({ ok: false, error: 'El nombre del alimento es obligatorio' });
      return;
    }

    const cantidad = stock_inicial !== undefined && stock_inicial !== '' ? Number(stock_inicial) : 0;
    if (!Number.isInteger(cantidad) || cantidad < 0) {
      res.status(400).json({ ok: false, error: 'La cantidad de stock debe ser un número entero mayor o igual a 0' });
      return;
    }

    const alimento = AlimentoModel.guardarAlimento(
      granjaDestino,
      String(nombre).trim(),
      presentacion ? String(presentacion).trim() : 'Bulto 40kg',
      cantidad
    );

    res.status(201).json({
      ok: true,
      mensaje: `Alimento "${alimento.nombre}" guardado correctamente en ${granja.granja}`,
      alimento,
    });
  },
};
