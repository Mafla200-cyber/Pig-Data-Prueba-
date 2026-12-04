"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PedidoController = void 0;
const pedido_model_1 = require("./pedido.model");
const alimento_model_1 = require("../alimentos/alimento.model");
const granja_model_1 = require("../granjas/granja.model");
const alerta_model_1 = require("../alertas/alerta.model");
exports.PedidoController = {
    // GET /api/pedidos/granja/:granjaId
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
        const diaActual = (0, granja_model_1.obtenerDiaSemanaActual)();
        const diasPermitidos = (granja.dias_pedido || '')
            .split(',')
            .map((d) => d.trim().toUpperCase())
            .filter(Boolean);
        const puedePedirHoy = diasPermitidos.includes(diaActual);
        const pedidos = pedido_model_1.PedidoModel.listarPorGranja(granjaId);
        res.json({
            ok: true,
            dia_actual: diaActual,
            dias_permitidos: diasPermitidos,
            puede_pedir_hoy: puedePedirHoy,
            pedidos,
        });
    },
    // POST /api/pedidos (Hacer pedido de alimento validando día permitido por granja y notificando al Admin)
    crearPedido(req, res) {
        const user = req.usuario;
        if (!user) {
            res.status(401).json({ ok: false, error: 'No autenticado' });
            return;
        }
        const { granja_id, alimento_id, cantidad, observacion } = req.body;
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
        // Validación de parametrización de días por granja (Lunes a Domingo)
        const diaActual = (0, granja_model_1.obtenerDiaSemanaActual)();
        const diasPermitidos = (granja.dias_pedido || '')
            .split(',')
            .map((d) => d.trim().toUpperCase())
            .filter(Boolean);
        if (!diasPermitidos.includes(diaActual)) {
            const textoDias = diasPermitidos.length > 0 ? diasPermitidos.join(', ') : 'Ninguno configurado';
            res.status(403).json({
                ok: false,
                bloqueado_por_dia: true,
                dia_actual: diaActual,
                dias_permitidos: diasPermitidos,
                error: `No está habilitado realizar pedidos hoy (${diaActual}) en la granja "${granja.granja}". Días autorizados por el Administrador: ${textoDias}.`,
            });
            return;
        }
        if (!alimento_id) {
            res.status(400).json({ ok: false, error: 'Selecciona un alimento del catálogo' });
            return;
        }
        const alimento = alimento_model_1.AlimentoModel.buscarPorId(String(alimento_id));
        if (!alimento || alimento.granja_id !== granjaDestino) {
            res.status(404).json({ ok: false, error: 'El alimento seleccionado no pertenece a esta granja' });
            return;
        }
        const cantidadNum = Number(cantidad);
        if (!Number.isInteger(cantidadNum) || cantidadNum <= 0) {
            res.status(400).json({ ok: false, error: 'La cantidad solicitada debe ser un número entero mayor a 0' });
            return;
        }
        const pedido = pedido_model_1.PedidoModel.crearPedido({
            granjaId: granjaDestino,
            alimentoId: alimento.id,
            usuarioId: user.id,
            cantidad: cantidadNum,
            observacion: observacion ? String(observacion).trim() : '',
        });
        // Generar Alerta inmediata para el Administrador indicando quién pidió y en qué momento
        alerta_model_1.AlertaModel.crearAlerta({
            granjaId: granjaDestino,
            usuarioId: user.id,
            pedidoId: pedido.id,
            tipo: 'NUEVO_PEDIDO',
            titulo: `Nuevo pedido de alimento — ${granja.granja}`,
            mensaje: `El usuario "${user.nombre}" (${user.usuario}) solicitó ${cantidadNum} unidad(es) (${alimento.presentacion}) de "${alimento.nombre}" para la granja "${granja.granja}" el ${pedido.fecha_pedido}.`,
        });
        res.status(201).json({
            ok: true,
            mensaje: `Pedido de ${cantidadNum} (${alimento.presentacion}) de "${alimento.nombre}" registrado. Se envió alerta al Administrador.`,
            pedido,
        });
    },
    // PATCH /api/pedidos/:id/confirmar (Confirmar llegada del pedido, sumar al stock y enviar alerta al Admin)
    confirmarRecepcion(req, res) {
        const user = req.usuario;
        if (!user) {
            res.status(401).json({ ok: false, error: 'No autenticado' });
            return;
        }
        const pedidoId = String(req.params.id || '');
        const pedido = pedido_model_1.PedidoModel.buscarPorId(pedidoId);
        if (!pedido) {
            res.status(404).json({ ok: false, error: 'Pedido no encontrado' });
            return;
        }
        if (user.rol !== 'ADMIN' && pedido.granja_id !== user.granja_id) {
            res.status(403).json({ ok: false, error: 'Solo puedes confirmar pedidos de tu granja asignada' });
            return;
        }
        if (pedido.estado === 'RECIBIDO') {
            res.status(400).json({ ok: false, error: 'Este pedido ya fue confirmado anteriormente' });
            return;
        }
        const pedidoConfirmado = pedido_model_1.PedidoModel.confirmarRecepcion(pedido.id, user.id);
        // Sumar automáticamente la cantidad recibida al stock del alimento en la granja
        alimento_model_1.AlimentoModel.incrementarStock(pedido.alimento_id, pedido.cantidad);
        // Enviar alerta al Administrador indicando quién confirmó la recepción y en qué momento
        alerta_model_1.AlertaModel.crearAlerta({
            granjaId: pedido.granja_id,
            usuarioId: user.id,
            pedidoId: pedido.id,
            tipo: 'PEDIDO_RECIBIDO',
            titulo: `Pedido recibido en ${pedido.granja_nombre || 'Granja'}`,
            mensaje: `El usuario "${user.nombre}" (${user.usuario}) confirmó la llegada de ${pedido.cantidad} unidad(es) (${pedido.presentacion}) de "${pedido.alimento_nombre}" en "${pedido.granja_nombre}" el ${pedidoConfirmado?.fecha_recepcion}. Stock actualizado automáticamente.`,
        });
        res.json({
            ok: true,
            mensaje: `Llegada de pedido confirmada. Se sumaron ${pedido.cantidad} unidad(es) al inventario y se notificó al Administrador.`,
            pedido: pedidoConfirmado,
        });
    },
};
