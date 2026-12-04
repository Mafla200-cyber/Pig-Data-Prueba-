(function (global) {
  const STORAGE_KEY = 'pigdata_2_pwa_demo_v1';
  const SESSION_KEY = 'pigdata_2_pwa_session_v1';

  const INITIAL_DB = {
    usuarios: [
      { id: 1, nombre: 'Vanessa Restrepo', usuario: 'v.restrepo', pass: 'goloso2026', rol: 'Administrador' },
      { id: 2, nombre: 'Jhonatan Ruiz', usuario: 'j.ruiz', pass: 'goloso2026', rol: 'Supervisor' },
      { id: 3, nombre: 'Carlos Mendoza', usuario: 'c.mendoza', pass: 'goloso2026', rol: 'Granjero' },
      { id: 4, nombre: 'Laura Gómez', usuario: 'l.gomez', pass: 'goloso2026', rol: 'Comercial' }
    ],
    granjas: [
      { id: 'GR01', nombre: 'Granja Los Primos', propiedad: 'Propia', ubicacion: 'Antioquia · Norte', procedencias: ['GR03', 'GR04'] },
      { id: 'GR02', nombre: 'Granja El Recreo', propiedad: 'Integrada', ubicacion: 'Valle del Cauca · Sur', procedencias: ['GR03', 'GR04'] },
      { id: 'GR03', nombre: 'Granja Lya', propiedad: 'Propia', ubicacion: 'Eje Cafetero', procedencias: ['GR01'] },
      { id: 'GR04', nombre: 'Granja Pinos', propiedad: 'Arrendada', ubicacion: 'Tolima · Centro', procedencias: ['GR03'] }
    ],
    modulos: [
      { id: 101, granja_id: 'GR01', codigo: 'MOD-01', nombre: 'Módulo Ceba Norte', sitio: 'ceba' },
      { id: 102, granja_id: 'GR01', codigo: 'MOD-02', nombre: 'Módulo Precebos A', sitio: 'precebos' },
      { id: 103, granja_id: 'GR01', codigo: 'MOD-03', nombre: 'Módulo Cría y Desteto', sitio: 'cria' },
      { id: 201, granja_id: 'GR02', codigo: 'MOD-01', nombre: 'Módulo Ceba Sur', sitio: 'ceba' },
      { id: 202, granja_id: 'GR02', codigo: 'MOD-02', nombre: 'Módulo Precebos Sur', sitio: 'precebos' },
      { id: 301, granja_id: 'GR03', codigo: 'MOD-01', nombre: 'Módulo Reemplazos y Cría', sitio: 'reemplazos' },
      { id: 401, granja_id: 'GR04', codigo: 'MOD-01', nombre: 'Módulo Ceba Central', sitio: 'ceba' }
    ],
    corrales: [
      { id: 1, modulo_id: 101, codigo: 'C-01', sitio: 'ceba', abrev: 'CB', lote: '26-48-CB-GR01', saldo: 148, piso: 'Slat completo', comedero: 'Tolva doble inox', capacidad: 160, alerta: false, estado: 'En meta' },
      { id: 2, modulo_id: 101, codigo: 'C-02', sitio: 'ceba', abrev: 'CB', lote: '26-48-CB-GR01', saldo: 132, piso: 'Slat completo', comedero: 'Tolva doble inox', capacidad: 160, alerta: false, estado: 'En meta' },
      { id: 3, modulo_id: 102, codigo: 'C-01', sitio: 'precebos', abrev: 'PB', lote: '26-49-PB-GR01', saldo: 112, piso: 'Plástico elevado', comedero: 'Tolva 8 bocas', capacidad: 130, alerta: false, estado: 'En meta' },
      { id: 4, modulo_id: 102, codigo: 'C-02', sitio: 'precebos', abrev: 'PB', lote: '26-49-PB-GR01', saldo: 26, piso: 'Plástico elevado', comedero: 'Tolva 8 bocas', capacidad: 130, alerta: true, estado: 'Saldo 26 (<=30)' },
      { id: 5, modulo_id: 103, codigo: 'C-01', sitio: 'cria', abrev: 'CR', lote: '26-50-CR-GR01', saldo: 84, piso: 'Mixto paridera', comedero: 'Individual madre', capacidad: 100, alerta: false, estado: 'En lactancia' },

      { id: 6, modulo_id: 201, codigo: 'C-01', sitio: 'ceba', abrev: 'CB', lote: '26-46-CB-GR02', saldo: 24, piso: 'Cemento ranurado', comedero: 'Tolva húmedo-seco', capacidad: 120, alerta: true, estado: 'Saldo 24 (<=30)' },
      { id: 7, modulo_id: 201, codigo: 'C-02', sitio: 'ceba', abrev: 'CB', lote: '26-46-CB-GR02', saldo: 98, piso: 'Cemento ranurado', comedero: 'Tolva húmedo-seco', capacidad: 120, alerta: false, estado: 'En meta' },
      { id: 8, modulo_id: 202, codigo: 'C-01', sitio: 'precebos', abrev: 'PB', lote: '26-49-PB-GR02', saldo: 91, piso: 'Plástico elevado', comedero: 'Tolva 6 bocas', capacidad: 110, alerta: false, estado: 'En meta' },
      { id: 9, modulo_id: 202, codigo: 'C-02', sitio: 'precebos', abrev: 'PB', lote: '26-49-PB-GR02', saldo: 88, piso: 'Plástico elevado', comedero: 'Tolva 6 bocas', capacidad: 110, alerta: false, estado: 'En meta' },

      { id: 10, modulo_id: 301, codigo: 'C-01', sitio: 'reemplazos', abrev: 'CR', lote: '26-47-CR-GR03', saldo: 64, piso: 'Concreto antideslizante', comedero: 'Automático línea', capacidad: 80, alerta: false, estado: 'En meta' },
      { id: 11, modulo_id: 301, codigo: 'C-02', sitio: 'destetos', abrev: 'DT', lote: '26-47-CR-GR03', saldo: 78, piso: 'Plástico elevado', comedero: 'Tolva 6 bocas', capacidad: 90, alerta: false, estado: 'En meta' },

      { id: 12, modulo_id: 401, codigo: 'C-01', sitio: 'ceba', abrev: 'CB', lote: '26-45-CB-GR04', saldo: 115, piso: 'Slat parcial', comedero: 'Tolva inox', capacidad: 140, alerta: false, estado: 'En meta' },
      { id: 13, modulo_id: 401, codigo: 'C-02', sitio: 'ceba', abrev: 'CB', lote: '26-45-CB-GR04', saldo: 28, piso: 'Slat parcial', comedero: 'Tolva inox', capacidad: 140, alerta: true, estado: 'Saldo 28 (<=30)' }
    ],
    bodegas: [
      { id: 1, granja_id: 'GR01', nombre: 'Silo Ceba Los Primos', producto: 'Concentrado Ceba Final', stock_kg: 12400 },
      { id: 2, granja_id: 'GR01', nombre: 'Bodega Precebos Norte', producto: 'Pre-iniciador Fase 1', stock_kg: 4600 },
      { id: 3, granja_id: 'GR02', nombre: 'Silo Ceba Recreo', producto: 'Concentrado Ceba Final', stock_kg: 9800 },
      { id: 4, granja_id: 'GR02', nombre: 'Bodega General Recreo', producto: 'Pre-iniciador Fase 1', stock_kg: 1250 },
      { id: 5, granja_id: 'GR03', nombre: 'Bodega Cría Lya', producto: 'Lactancia Alta Energía', stock_kg: 5200 },
      { id: 6, granja_id: 'GR04', nombre: 'Silo Central Pinos', producto: 'Concentrado Ceba', stock_kg: 7100 },
      { id: 7, granja_id: 'GR04', nombre: 'Bodega Auxiliar Pinos', producto: 'Suplemento Mineral', stock_kg: 1900 }
    ],
    sucursales: [
      { id: 'SUC-01', nombre: 'Frigorífico Goloso Central' },
      { id: 'SUC-02', nombre: 'Procesadora Norte' },
      { id: 'SUC-03', nombre: 'Punto de Venta Principal' }
    ],
    vehiculos: ['TRK-402 · Camión Jaula', 'FUR-118 · Furgón', 'GRN-209 · Granelero'],
    causas_mortalidad: ['Respiratoria', 'Digestiva / Diarrea', 'Aplastamiento', 'Muerte súbita', 'Baja viabilidad'],
    logs: [
      { id: 1, corral_id: 6, grupo: 'Cerdos', accion: '2. Salidas', detalle: '12 cerdos a Frigorífico Goloso Central (TRK-402)', usuario: 'Laura Gómez', fecha: 'Hoy 08:15' },
      { id: 2, corral_id: 6, grupo: 'Alimento', accion: '3. Consumo', detalle: '180 kg desde Silo Ceba Recreo', usuario: 'Carlos Mendoza', fecha: 'Ayer 16:40' }
    ]
  };

  const GROUPS_CONFIG = {
    cerdos: {
      label: 'Cerdos',
      options: [
        { id: 'entrada', num: '1. Entrada', title: '1. Entrada de Cerdos' },
        { id: 'salidas', num: '2. Salidas', title: '2. Salida de Cerdos' },
        { id: 'mortalidad', num: '3. Mortalidad', title: '3. Registro de Mortalidad' }
      ]
    },
    alimento: {
      label: 'Alimento',
      options: [
        { id: 'entrada', num: '1. Entrada', title: '1. Entrada de Alimento' },
        { id: 'salida', num: '2. Salida', title: '2. Salida de Alimento' },
        { id: 'consumo', num: '3. Consumo', title: '3. Consumo en Corral' }
      ]
    },
    sitios: {
      label: 'Programación / Sitios',
      options: [
        { id: 'ceba', num: '1. Ceba', title: '1. Programación · Ceba' },
        { id: 'precebos', num: '2. Precebos', title: '2. Programación · Precebos' },
        { id: 'reemplazos', num: '3. Reemplazos', title: '3. Programación · Reemplazos' },
        { id: 'destetos', num: '4. Destetos', title: '4. Programación · Destetos' }
      ]
    }
  };

  const LEGACY_ALIASES = {
    admin: { usuario: 'v.restrepo', pass: '123456' },
    usuario: { usuario: 'j.ruiz', pass: '123456' },
    granjero: { usuario: 'c.mendoza', pass: '123456' }
  };

  function cloneInitialDB() {
    return JSON.parse(JSON.stringify(INITIAL_DB));
  }

  function loadDB() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_e) {}
    return cloneInitialDB();
  }

  function saveDB(db) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (_e) {}
  }

  function resetDB() {
    const fresh = cloneInitialDB();
    saveDB(fresh);
    return fresh;
  }

  function getSession() {
    try {
      const raw = global.localStorage.getItem(SESSION_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_e) {}
    return null;
  }

  function setSession(user) {
    const safeUser = {
      id: user.id,
      nombre: user.nombre,
      usuario: user.usuario,
      rol: user.rol
    };
    try {
      global.localStorage.setItem(SESSION_KEY, JSON.stringify(safeUser));
    } catch (_e) {}
    return safeUser;
  }

  function clearSession() {
    try {
      global.localStorage.removeItem(SESSION_KEY);
    } catch (_e) {}
  }

  function authenticate(usuarioInput, passwordInput) {
    const u = String(usuarioInput || '').trim().toLowerCase();
    const p = String(passwordInput || '').trim();
    const db = loadDB();

    const direct = db.usuarios.find((usr) => usr.usuario.toLowerCase() === u && usr.pass === p);
    if (direct) return setSession(direct);

    const alias = LEGACY_ALIASES[u];
    if (alias && alias.pass === p) {
      const mapped = db.usuarios.find((usr) => usr.usuario === alias.usuario);
      if (mapped) return setSession(mapped);
    }

    return null;
  }

  global.PIGDATA_STORE = {
    STORAGE_KEY,
    SESSION_KEY,
    INITIAL_DB,
    GROUPS_CONFIG,
    loadDB,
    saveDB,
    resetDB,
    getSession,
    setSession,
    clearSession,
    authenticate
  };
})(window);
