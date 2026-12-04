"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AlertaController = void 0;
const alerta_model_1 = require("./alerta.model");
exports.AlertaController = {
    // GET /api/alertas/stream (Server-Sent Events en tiempo real inmediato < 50ms para el ADMIN)
    stream(req, res) {
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no');
        // Pulso inicial
        res.write(`data: ${JSON.stringify({ tipo: 'CONEXION_ESTABLECIDA', mensaje: 'Canal en tiempo real conectado' })}\n\n`);
        const desuscribir = (0, alerta_model_1.suscribirAlertaStream)((alerta) => {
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
    listar(req, res) {
        const granjaId = req.query.granja_id ? String(req.query.granja_id) : undefined;
        const resultado = alerta_model_1.AlertaModel.listarAlertas(granjaId);
        res.json({
            ok: true,
            ...resultado,
        });
    },
    // PATCH /api/alertas/:id/leer (Solo ADMIN)
    marcarLeida(req, res) {
        const id = String(req.params.id || '');
        alerta_model_1.AlertaModel.marcarLeida(id);
        res.json({ ok: true, mensaje: 'Alerta marcada como leída' });
    },
    // PATCH /api/alertas/leer-todas (Solo ADMIN)
    marcarTodasLeidas(_req, res) {
        alerta_model_1.AlertaModel.marcarTodasLeidas();
        res.json({ ok: true, mensaje: 'Todas las alertas fueron marcadas como leídas' });
    },
};
