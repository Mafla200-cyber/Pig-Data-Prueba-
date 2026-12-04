"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const node_path_1 = __importDefault(require("node:path"));
const node_os_1 = __importDefault(require("node:os"));
const database_1 = __importDefault(require("./config/database"));
const auth_model_1 = require("./modules/auth/auth.model");
const auth_routes_1 = __importDefault(require("./modules/auth/auth.routes"));
const granja_routes_1 = __importDefault(require("./modules/granjas/granja.routes"));
const cerdo_routes_1 = __importDefault(require("./modules/cerdos/cerdo.routes"));
const alimento_routes_1 = __importDefault(require("./modules/alimentos/alimento.routes"));
const pedido_routes_1 = __importDefault(require("./modules/pedidos/pedido.routes"));
const alerta_routes_1 = __importDefault(require("./modules/alertas/alerta.routes"));
const app = (0, express_1.default)();
const PORT = 3000;
app.use((0, cors_1.default)());
app.use(express_1.default.json());
// 1. Servir la aplicación web y archivos PWA (manifest.json, sw.js) desde public/
const publicPath = node_path_1.default.resolve(__dirname, '../public');
app.use(express_1.default.static(publicPath));
// 2. Sembrar Granja Principal y usuarios iniciales si la BD está vacía
auth_model_1.AuthModel.sembrarDatosIniciales();
// 3. Registrar módulos del sistema
app.use('/api/auth', auth_routes_1.default);
app.use('/api/granjas', granja_routes_1.default);
app.use('/api/cerdos', cerdo_routes_1.default);
app.use('/api/alimentos', alimento_routes_1.default);
app.use('/api/pedidos', pedido_routes_1.default);
app.use('/api/alertas', alerta_routes_1.default);
// 4. Ruta de estado del servidor
app.get('/api/health', (_req, res) => {
    const resultado = database_1.default.prepare('SELECT 1 AS conectado').get();
    res.json({ ok: true, bd: resultado });
});
function obtenerIpLocal() {
    const interfaces = node_os_1.default.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name] || []) {
            if (iface.family === 'IPv4' && !iface.internal) {
                return iface.address;
            }
        }
    }
    return 'localhost';
}
app.listen(PORT, '0.0.0.0', () => {
    const ip = obtenerIpLocal();
    console.log(`========================================================`);
    console.log(`  GOLOSO PIG DATA ERP — SERVIDOR PWA ACTIVO`);
    console.log(`  En este PC:      http://localhost:${PORT}`);
    console.log(`  En tu Celular:   http://${ip}:${PORT}`);
    console.log(`========================================================`);
});
