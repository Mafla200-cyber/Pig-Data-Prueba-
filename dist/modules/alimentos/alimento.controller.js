"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AlimentoController = void 0;
const alimento_model_1 = require("./alimento.model");
const granja_model_1 = require("../granjas/granja.model");
exports.AlimentoController = {
    // GET /api/alimentos/granja/:granjaId
    listarPorGranja(req, res) {
        const user = req.usuario;
        if (!user) {
            res.status(401).json({ ok: false, error: 'No autenticado' });
            return;
        }
        let granjaId = String(req.params.granjaId || '');
        if (user.rol !== 'ADMIN' && user.granja_id) {
            granjaId = user.granja_id;
        }
        let granja = granja_model_1.GranjaModel.obtenerResumenPorId(granjaId);
        if (!granja) {
            const fallback = user.granja_id || granja_model_1.GranjaModel.listarTodasConResumen()[0]?.granja_id;
            if (fallback) {
                granjaId = fallback;
                granja = granja_model_1.GranjaModel.obtenerResumenPorId(granjaId);
            }
        }
        if (!granja) {
            res.status(404).json({ ok: false, error: 'Granja no encontrada' });
            return;
        }
        const alimentos = alimento_model_1.AlimentoModel.listarPorGranja(granjaId);
        res.json({
            ok: true,
            alimentos,
        });
    },
    // POST /api/alimentos (Guardar alimento o ingresar stock en la granja)
    guardarAlimento(req, res) {
        const user = req.usuario;
        if (!user) {
            res.status(401).json({ ok: false, error: 'No autenticado' });
            return;
        }
        const { granja_id, nombre, presentacion, stock_inicial } = req.body;
        let granjaDestino = user.rol === 'ADMIN' ? String(granja_id || user.granja_id || '') : String(user.granja_id || '');
        let granja = granjaDestino ? granja_model_1.GranjaModel.obtenerResumenPorId(granjaDestino) : undefined;
        if (!granja) {
            const fallback = user.granja_id || granja_model_1.GranjaModel.listarTodasConResumen()[0]?.granja_id;
            if (fallback) {
                granjaDestino = fallback;
                granja = granja_model_1.GranjaModel.obtenerResumenPorId(granjaDestino);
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
        const alimento = alimento_model_1.AlimentoModel.guardarAlimento(granjaDestino, String(nombre).trim(), presentacion ? String(presentacion).trim() : 'Bulto 40kg', cantidad);
        res.status(201).json({
            ok: true,
            mensaje: `Alimento "${alimento.nombre}" guardado correctamente en ${granja.granja}`,
            alimento,
        });
    },
};
