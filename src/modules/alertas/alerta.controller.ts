import { Response } from 'express';
import { AlertaModel, suscribirAlertaStream } from './alerta.model';
import { AuthRequest } from '../../shared/auth.middleware';

export const AlertaController = {
  // GET /api/alertas/stream (Server-Sent Events en tiempo real inmediato < 50ms para el ADMIN)
  stream(req: AuthRequest, res: Response): void {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');

    // Pulso inicial
    res.write(`data: ${JSON.stringify({ tipo: 'CONEXION_ESTABLECIDA', mensaje: 'Canal en tiempo real conectado' })}\n\n`);

    const desuscribir = suscribirAlertaStream((alerta) => {
      res.write(`data: ${JSON.stringify(alerta)}\n\n`);
    });

    const keepAlive = setInterval(() => {
      res.write(': ping\n\n');
    }, 15000);

    req.on('close', () => {
      clearInterval(keepAlive);
      desuscribir();
    });
  },

  // GET /api/alertas (Solo ADMIN)
  listar(req: AuthRequest, res: Response): void {
    const granjaId = req.query.granja_id ? String(req.query.granja_id) : undefined;
    const resultado = AlertaModel.listarAlertas(granjaId);
    res.json({
      ok: true,
      ...resultado,
    });
  },

  // PATCH /api/alertas/:id/leer (Solo ADMIN)
  marcarLeida(req: AuthRequest, res: Response): void {
    const id = String(req.params.id || '');
    AlertaModel.marcarLeida(id);
    res.json({ ok: true, mensaje: 'Alerta marcada como leída' });
  },

  // PATCH /api/alertas/leer-todas (Solo ADMIN)
  marcarTodasLeidas(_req: AuthRequest, res: Response): void {
    AlertaModel.marcarTodasLeidas();
    res.json({ ok: true, mensaje: 'Todas las alertas fueron marcadas como leídas' });
  },
};
