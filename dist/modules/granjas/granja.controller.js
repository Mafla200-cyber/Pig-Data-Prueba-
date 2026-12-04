"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GranjaController = void 0;
const granja_model_1 = require("./granja.model");
exports.GranjaController = {
    // GET /api/granjas
    listarGranjas(req, res) {
        const user = req.usuario;
        if (!user) {
            res.status(401).json({ ok: false, error: 'No autenticado' });
            return;
        }
        const diaActual = (0, granja_model_1.obtenerDiaSemanaActual)();
        if (user.rol === 'ADMIN') {
            const granjas = granja_model_1.GranjaModel.listarTodasConResumen();
            res.json({ ok: true, dia_actual: diaActual, granjas });
            return;
        }
        if (!user.granja_id) {
            res.json({ ok: true, dia_actual: diaActual, granjas: [] });
            return;
        }
        const miGranja = granja_model_1.GranjaModel.obtenerResumenPorId(user.granja_id);
        res.json({ ok: true, dia_actual: diaActual, granjas: miGranja ? [miGranja] : [] });
    },
    // POST /api/granjas (Solo ADMIN)
    crearGranja(req, res) {
        const { nombre, ubicacion, dias_pedido } = req.body;
        if (!nombre || !String(nombre).trim()) {
            res.status(400).json({ ok: false, error: 'El nombre de la granja es obligatorio' });
            return;
        }
        const nombreLimpio = String(nombre).trim();
        const ubicacionLimpia = ubicacion ? String(ubicacion).trim() : '';
        const existente = granja_model_1.GranjaModel.buscarPorNombre(nombreLimpio);
        if (existente) {
            res.status(409).json({ ok: false, error: 'Ya existe una granja registrada con ese nombre' });
            return;
        }
        let diasTexto = 'LUNES,MARTES,MIERCOLES,JUEVES,VIERNES,SABADO,DOMINGO';
        if (Array.isArray(dias_pedido)) {
            const filtrados = dias_pedido
                .map((d) => String(d).toUpperCase().trim())
                .filter((d) => granja_model_1.DIAS_SEMANA.includes(d));
            diasTexto = filtrados.join(',');
        }
        const nueva = granja_model_1.GranjaModel.crearGranja(nombreLimpio, ubicacionLimpia, diasTexto);
        const resumen = granja_model_1.GranjaModel.obtenerResumenPorId(nueva.id);
        res.status(201).json({
            ok: true,
            mensaje: 'Granja creada con éxito',
            granja: resumen || nueva,
        });
    },
    // PUT /api/granjas/:id/dias-pedido (Solo ADMIN: parametrizar días de Lunes a Domingo por granja)
    actualizarDiasPedido(req, res) {
        const granjaId = String(req.params.id || '');
        const { dias } = req.body;
        if (!Array.isArray(dias)) {
            res.status(400).json({ ok: false, error: 'Debes enviar la lista de días habilitados' });
            return;
        }
        const existente = granja_model_1.GranjaModel.obtenerResumenPorId(granjaId);
        if (!existente) {
            res.status(404).json({ ok: false, error: 'La granja especificada no existe' });
            return;
        }
        const diasValidos = dias
            .map((d) => String(d).toUpperCase().trim())
            .filter((d) => granja_model_1.DIAS_SEMANA.includes(d));
        const actualizada = granja_model_1.GranjaModel.actualizarDiasPedido(granjaId, diasValidos);
        res.json({
            ok: true,
            mensaje: `Días de pedido actualizados para ${existente.granja}`,
            granja: actualizada,
        });
    },
};
