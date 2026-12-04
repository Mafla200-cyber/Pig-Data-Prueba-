import express, { Request, Response } from 'express';
import cors from 'cors';
import path from 'node:path';
import os from 'node:os';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(cors());
app.use(express.json());

// Servir la aplicación web y archivos PWA (manifest.json, sw.js) desde public/
const publicPath = path.resolve(__dirname, '../public');
app.use(express.static(publicPath));

// Ruta de estado del servidor (modo demostración 100% sin base de datos)
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, mode: 'demo-sin-bd' });
});

function obtenerIpLocal(): string {
  const interfaces = os.networkInterfaces();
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
  console.log('========================================================');
  console.log('  GOLOSO PIGDATA 2.0 — SERVIDOR PWA (MODO SIN BD)');
  console.log(`  En este PC:      http://localhost:${PORT}`);
  console.log(`  En tu Celular:   http://${ip}:${PORT}`);
  console.log('========================================================');
});
