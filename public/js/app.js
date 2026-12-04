(function () {
  if (window.self !== window.top) {
    document.body.classList.add('in-mobile-frame');
  }

  const STORE = window.PIGDATA_STORE;
  const GROUPS_CONFIG = STORE.GROUPS_CONFIG;

  const sessionUser = STORE.getSession();
  if (!sessionUser) {
    window.location.href = '/index.html';
    return;
  }

  // Registrar Service Worker para PWA y funcionamiento sin conexión
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }

  let deferredPrompt = null;
  const INSTALL_HIDDEN_KEY = 'pigdata_install_dismissed';
  const btnInstalarPwaTop = document.getElementById('btnInstalarPwaTop');
  const demoFeedbackBanner = document.getElementById('demoFeedbackBanner');
  const installModalBackdrop = document.getElementById('installModalBackdrop');
  let feedbackTimer = null;

  function isStandaloneMode() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  }

  function updateInstallButtonVisibility(forceShow = false) {
    if (!btnInstalarPwaTop) return;
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(INSTALL_HIDDEN_KEY) === '1';
    } catch (_e) {}

    const shouldShow = forceShow || (!isStandaloneMode() && !dismissed);
    btnInstalarPwaTop.style.display = shouldShow ? 'inline-block' : 'none';

    if (forceShow) {
      btnInstalarPwaTop.classList.remove('btn-install-pulse');
      void btnInstalarPwaTop.offsetWidth;
      btnInstalarPwaTop.classList.add('btn-install-pulse');
    }
  }

  function showDemoFeedback(msg) {
    if (!demoFeedbackBanner) return;
    demoFeedbackBanner.textContent = msg;
    demoFeedbackBanner.classList.remove('hidden');
    if (feedbackTimer) clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => {
      demoFeedbackBanner.classList.add('hidden');
    }, 5500);
  }

  function openInstallHelpModal() {
    if (installModalBackdrop) installModalBackdrop.classList.add('open');
  }

  function closeInstallHelpModal() {
    if (installModalBackdrop) installModalBackdrop.classList.remove('open');
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    try {
      localStorage.removeItem(INSTALL_HIDDEN_KEY);
    } catch (_e) {}
    updateInstallButtonVisibility(true);
  });

  if (btnInstalarPwaTop) {
    btnInstalarPwaTop.addEventListener('click', async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        deferredPrompt = null;
        if (choice && choice.outcome === 'accepted') {
          try {
            localStorage.setItem(INSTALL_HIDDEN_KEY, '1');
          } catch (_e) {}
          updateInstallButtonVisibility(false);
        }
        return;
      }
      openInstallHelpModal();
    });
  }

  updateInstallButtonVisibility(false);

  let DB = STORE.loadDB();

  const STATE = {
    user: sessionUser,
    selectedGranjaId: DB.granjas[1] ? DB.granjas[1].id : DB.granjas[0].id, // GR02 por defecto
    mobileLevel: 'granjas', // 'granjas' | 'modulos' (en <= 640px)
    openModules: {}, // Todos los módulos cerrados por defecto
    modalCorralId: null,
    activeGroup: 'cerdos',
    activeOption: null, // Oculto hasta pulsar opción
    toastMsg: '',
    toastType: ''
  };

  function getGranja(id) {
    return DB.granjas.find((g) => g.id === id);
  }

  function getModulosByGranja(granjaId) {
    return DB.modulos.filter((m) => m.granja_id === granjaId);
  }

  function getCorralesByModulo(moduloId) {
    return DB.corrales.filter((c) => c.modulo_id === moduloId);
  }

  function getGranjaStats(granjaId) {
    const mods = getModulosByGranja(granjaId);
    const modIds = mods.map((m) => m.id);
    const corrales = DB.corrales.filter((c) => modIds.includes(c.modulo_id));
    const cerdos = corrales.reduce((sum, c) => sum + Number(c.saldo || 0), 0);
    const hasAlert = corrales.some((c) => c.saldo <= 30 || c.alerta);
    return { modulos: mods.length, corrales: corrales.length, cerdos, hasAlert };
  }

  function syncBodyLevelClass() {
    document.body.classList.toggle('mobile-in-farms', STATE.mobileLevel === 'granjas');
    document.body.classList.toggle('mobile-in-modules', STATE.mobileLevel === 'modulos');
  }

  function renderTopMeta() {
    document.getElementById('userNameLabel').textContent = STATE.user.nombre;
    document.getElementById('userRoleLabel').textContent = STATE.user.rol;

    const totalPigs = DB.corrales.reduce((s, c) => s + Number(c.saldo || 0), 0);
    document.getElementById('globalSummaryPill').innerHTML =
      `<strong>${totalPigs}</strong> cerdos · <strong>${DB.modulos.length}</strong> módulos · <strong>${DB.corrales.length}</strong> corrales`;
  }

  function renderSubbar() {
    const granja = getGranja(STATE.selectedGranjaId);
    const mods = getModulosByGranja(STATE.selectedGranjaId);
    const allOpen = mods.length > 0 && mods.every((m) => STATE.openModules[m.id]);

    const crumbWrap = document.getElementById('crumbWrap');
    const toggleBtn = document.getElementById('btnToggleAllModules');
    const isMobile = window.innerWidth <= 640;

    if (isMobile && STATE.mobileLevel === 'granjas') {
      crumbWrap.innerHTML = '<span>Mapa de Granjas · 4 activas</span>';
      toggleBtn.classList.add('hidden');
    } else {
      const backHtml = isMobile
        ? '<button type="button" id="btnBackGranjas" class="back-btn">← Granjas</button>'
        : '<span style="color: var(--muted);">Granja seleccionada:</span>';
      crumbWrap.innerHTML = `${backHtml}<span>${granja.id} · ${granja.nombre}</span>`;
      toggleBtn.classList.remove('hidden');
      toggleBtn.textContent = allOpen ? 'Contraer todos' : 'Expandir todos';

      const backBtn = document.getElementById('btnBackGranjas');
      if (backBtn) {
        backBtn.addEventListener('click', () => {
          STATE.mobileLevel = 'granjas';
          renderAll();
        });
      }
    }
  }

  function renderFarms() {
    const container = document.getElementById('farmsGrid');
    container.innerHTML = DB.granjas.map((g) => {
      const st = getGranjaStats(g.id);
      const isSelected = g.id === STATE.selectedGranjaId;
      return `
        <button type="button" class="farm-cube ${isSelected ? 'selected' : ''}" data-granja-id="${g.id}">
          <div>
            <div class="fc-top">
              <span class="fc-code">${g.id}</span>
              <span class="fc-dot ${st.hasAlert ? 'alert' : ''}" title="${st.hasAlert ? 'Saldo bajo (<=30)' : 'En meta'}"></span>
            </div>
            <div class="fc-name">${g.nombre}</div>
            <div class="fc-prop">${g.propiedad} · ${g.ubicacion}</div>
          </div>
          <div class="fc-stats">
            <div class="fc-stat"><strong>${st.cerdos}</strong><span>Cerdos</span></div>
            <div class="fc-stat"><strong>${st.modulos}</strong><span>Módulos</span></div>
          </div>
        </button>
      `;
    }).join('');

    container.querySelectorAll('[data-granja-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        STATE.selectedGranjaId = btn.getAttribute('data-granja-id');
        STATE.openModules = {}; // Todos los módulos cerrados por defecto
        STATE.mobileLevel = 'modulos';
        renderAll();
      });
    });
  }

  function renderModules() {
    const granja = getGranja(STATE.selectedGranjaId);
    const mods = getModulosByGranja(STATE.selectedGranjaId);
    const st = getGranjaStats(granja.id);

    document.getElementById('farmBannerCard').innerHTML = `
      <div>
        <div class="fb-title">
          ${granja.id} · ${granja.nombre}
          <span class="fb-badge">${granja.propiedad}</span>
        </div>
        <div class="fb-meta">${granja.ubicacion} · Procedencias autorizadas: ${granja.procedencias.join(', ')}</div>
      </div>
      <div class="summary-pill">
        <strong>${st.cerdos}</strong> cerdos en <strong>${mods.length}</strong> módulos
      </div>
    `;

    const stack = document.getElementById('modulesStack');
    stack.innerHTML = mods.map((m) => {
      const corrales = getCorralesByModulo(m.id);
      const totalPigs = corrales.reduce((s, c) => s + Number(c.saldo || 0), 0);
      const isOpen = !!STATE.openModules[m.id];

      const corralesHtml = corrales.map((c) => {
        const isAlert = c.saldo <= 30 || c.alerta;
        return `
          <button type="button" class="corral-cube ${isAlert ? 'alert' : ''}" data-corral-id="${c.id}">
            <div class="cc-top">
              <span class="cc-code">${c.codigo}</span>
              <span class="stage-pill">${c.abrev} · ${c.sitio}</span>
            </div>
            <div class="lote-tag">Lote: ${c.lote}</div>
            <div class="cc-bottom">
              <span class="cc-saldo">${c.saldo} cerdos</span>
              <span class="cc-status ${isAlert ? 'warn' : ''}">
                <span class="dot ${isAlert ? 'warn' : ''}"></span>
                ${isAlert ? 'Saldo <=30' : 'En meta'}
              </span>
            </div>
          </button>
        `;
      }).join('');

      return `
        <article class="mod-card ${isOpen ? 'open' : ''}">
          <button type="button" class="mod-header" data-modulo-id="${m.id}">
            <div>
              <div class="mod-code">${m.codigo} · ${m.nombre}</div>
              <div class="mod-sub">Sitio: ${m.sitio} · Clic para ${isOpen ? 'ocultar' : 'ver'} corrales</div>
            </div>
            <div class="mod-h-right">
              <span class="mod-count-pill">${corrales.length} corrales · ${totalPigs} cerdos</span>
              <span class="chevron">▼</span>
            </div>
          </button>
          <div class="mod-body">
            <div class="corrals-grid">${corralesHtml}</div>
          </div>
        </article>
      `;
    }).join('');

    stack.querySelectorAll('[data-modulo-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const modId = Number(btn.getAttribute('data-modulo-id'));
        STATE.openModules[modId] = !STATE.openModules[modId];
        renderModules();
        renderSubbar();
      });
    });

    stack.querySelectorAll('[data-corral-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        STATE.modalCorralId = Number(btn.getAttribute('data-corral-id'));
        STATE.activeGroup = 'cerdos';
        STATE.activeOption = null;
        STATE.toastMsg = '';
        STATE.toastType = '';
        renderCorralModal();
      });
    });
  }

  function buildCorralForm(corral, granja) {
    if (!STATE.activeOption) {
      return '<div class="form-hint-box">Selecciona una opción numerada arriba para desplegar el formulario de registro.</div>';
    }

    const grp = STATE.activeGroup;
    const opt = STATE.activeOption;
    const optObj = GROUPS_CONFIG[grp].options.find((o) => o.id === opt);
    const bodegasGranja = DB.bodegas.filter((b) => b.granja_id === granja.id);
    const bodegasOpts = bodegasGranja
      .map((b) => `<option value="${b.id}">${b.nombre} (${b.stock_kg} kg)</option>`)
      .join('');

    if (grp === 'cerdos' && opt === 'entrada') {
      return `
        <form id="corralActionForm" class="action-form-box">
          <h4 class="af-title">${optObj.title}</h4>
          <div class="form-row-2">
            <div class="field">
              <label>Cantidad de cerdos</label>
              <input name="cantidad" type="number" min="1" required placeholder="Ej: 20" />
            </div>
            <div class="field">
              <label>Granja de procedencia</label>
              <select name="procedencia">
                ${granja.procedencias.map((p) => `<option value="${p}">${p}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="field">
            <label>Vehículo de transporte</label>
            <select name="vehiculo">
              ${DB.vehiculos.map((v) => `<option value="${v}">${v}</option>`).join('')}
            </select>
          </div>
          <button type="submit" class="btn-primary-full">Guardar entrada</button>
        </form>
      `;
    }

    if (grp === 'cerdos' && opt === 'salidas') {
      return `
        <form id="corralActionForm" class="action-form-box">
          <h4 class="af-title">${optObj.title}</h4>
          <div class="form-row-2">
            <div class="field">
              <label>Cantidad (máx ${corral.saldo})</label>
              <input name="cantidad" type="number" min="1" max="${Math.max(1, corral.saldo)}" required placeholder="Ej: 10" />
            </div>
            <div class="field">
              <label>Sucursal / Destino</label>
              <select name="destino">
                ${DB.sucursales.map((s) => `<option value="${s.nombre}">${s.nombre}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="field">
            <label>Vehículo</label>
            <select name="vehiculo">
              ${DB.vehiculos.map((v) => `<option value="${v}">${v}</option>`).join('')}
            </select>
          </div>
          <button type="submit" class="btn-primary-full">Registrar salida</button>
        </form>
      `;
    }

    if (grp === 'cerdos' && opt === 'mortalidad') {
      return `
        <form id="corralActionForm" class="action-form-box">
          <h4 class="af-title">${optObj.title}</h4>
          <div class="form-row-2">
            <div class="field">
              <label>Cantidad (máx ${corral.saldo})</label>
              <input name="cantidad" type="number" min="1" max="${Math.max(1, corral.saldo)}" required placeholder="Ej: 1" />
            </div>
            <div class="field">
              <label>Causa de mortalidad</label>
              <select name="causa">
                ${DB.causas_mortalidad.map((c) => `<option value="${c}">${c}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="field">
            <label>Observación</label>
            <input name="obs" type="text" placeholder="Detalle corto..." />
          </div>
          <button type="submit" class="btn-primary-full">Registrar mortalidad</button>
        </form>
      `;
    }

    if (grp === 'alimento') {
      const isCria = corral.sitio === 'cria';
      return `
        <form id="corralActionForm" class="action-form-box">
          <h4 class="af-title">${optObj.title}</h4>
          <div class="field">
            <label>Bodega interna de ${granja.id}</label>
            <select name="bodega_id">${bodegasOpts}</select>
          </div>
          <div class="form-row-2">
            <div class="field">
              <label>Cantidad (kg)</label>
              <input name="kilos" type="number" min="1" required placeholder="Ej: 150" />
            </div>
            ${isCria ? `
              <div class="field">
                <label>N.º de Hembras</label>
                <input name="hembras" type="number" min="1" required value="14" />
              </div>
            ` : `
              <div class="field">
                <label>Lote del corral</label>
                <input type="text" value="${corral.lote}" readonly />
              </div>
            `}
          </div>
          <button type="submit" class="btn-primary-full">Guardar movimiento de alimento</button>
        </form>
      `;
    }

    // Programación / Sitios: ceba, precebos, reemplazos, destetos
    return `
      <form id="corralActionForm" class="action-form-box">
        <h4 class="af-title">${optObj.title}</h4>
        <div class="form-row-2">
          <div class="field">
            <label>Fecha programada</label>
            <input name="fecha" type="date" value="2026-12-04" required />
          </div>
          <div class="field">
            <label>Peso promedio (kg)</label>
            <input name="peso" type="number" min="1" step="0.5" placeholder="Ej: 28" />
          </div>
        </div>
        <div class="field">
          <label>Nota de programación</label>
          <input name="nota" type="text" placeholder="Traslado o cambio a ${opt}..." />
        </div>
        <button type="submit" class="btn-primary-full">Guardar programación</button>
      </form>
    `;
  }

  function handleActionSubmit(ev) {
    ev.preventDefault();
    const corral = DB.corrales.find((c) => c.id === STATE.modalCorralId);
    if (!corral) return;
    const fd = new FormData(ev.target);
    const grp = STATE.activeGroup;
    const opt = STATE.activeOption;
    const nowStr = new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });

    if (grp === 'cerdos') {
      const qty = Number(fd.get('cantidad') || 0);
      if (qty <= 0) return;

      if (opt === 'entrada') {
        corral.saldo += qty;
        corral.alerta = corral.saldo <= 30;
        DB.logs.unshift({
          id: Date.now(),
          corral_id: corral.id,
          grupo: 'Cerdos',
          accion: '1. Entrada',
          detalle: `+${qty} cerdos desde ${fd.get('procedencia')} (${fd.get('vehiculo')})`,
          usuario: STATE.user.nombre,
          fecha: `Hoy ${nowStr}`
        });
        STATE.toastType = 'ok';
        STATE.toastMsg = `Entrada registrada: +${qty} cerdos (Saldo: ${corral.saldo}).`;
      } else if (opt === 'salidas') {
        if (qty > corral.saldo) {
          STATE.toastType = 'err';
          STATE.toastMsg = 'La salida no puede superar el saldo actual del corral.';
          renderCorralModal();
          return;
        }
        corral.saldo -= qty;
        corral.alerta = corral.saldo <= 30;
        DB.logs.unshift({
          id: Date.now(),
          corral_id: corral.id,
          grupo: 'Cerdos',
          accion: '2. Salidas',
          detalle: `-${qty} cerdos a ${fd.get('destino')} (${fd.get('vehiculo')})`,
          usuario: STATE.user.nombre,
          fecha: `Hoy ${nowStr}`
        });
        STATE.toastType = 'ok';
        STATE.toastMsg = `Salida guardada: -${qty} cerdos (Saldo: ${corral.saldo}).`;
      } else if (opt === 'mortalidad') {
        if (qty > corral.saldo) {
          STATE.toastType = 'err';
          STATE.toastMsg = 'La mortalidad no puede superar el saldo actual del corral.';
          renderCorralModal();
          return;
        }
        corral.saldo -= qty;
        corral.alerta = corral.saldo <= 30;
        DB.logs.unshift({
          id: Date.now(),
          corral_id: corral.id,
          grupo: 'Cerdos',
          accion: '3. Mortalidad',
          detalle: `-${qty} baja(s) · ${fd.get('causa')}${fd.get('obs') ? ' · ' + fd.get('obs') : ''}`,
          usuario: STATE.user.nombre,
          fecha: `Hoy ${nowStr}`
        });
        STATE.toastType = 'ok';
        STATE.toastMsg = `Mortalidad registrada: -${qty} cerdos (Saldo: ${corral.saldo}).`;
      }
    } else if (grp === 'alimento') {
      const kg = Number(fd.get('kilos') || 0);
      const bodega = DB.bodegas.find((b) => b.id === Number(fd.get('bodega_id')));
      if (!bodega || kg <= 0) return;

      if (opt === 'entrada') {
        bodega.stock_kg += kg;
      } else {
        if (kg > bodega.stock_kg) {
          STATE.toastType = 'err';
          STATE.toastMsg = `Stock insuficiente en ${bodega.nombre} (${bodega.stock_kg} kg).`;
          renderCorralModal();
          return;
        }
        bodega.stock_kg -= kg;
      }

      const hembrasTxt = fd.get('hembras') ? ` · ${fd.get('hembras')} hembras` : '';
      const optTitle = GROUPS_CONFIG.alimento.options.find((o) => o.id === opt).num;
      DB.logs.unshift({
        id: Date.now(),
        corral_id: corral.id,
        grupo: 'Alimento',
        accion: optTitle,
        detalle: `${kg} kg en ${bodega.nombre}${hembrasTxt}`,
        usuario: STATE.user.nombre,
        fecha: `Hoy ${nowStr}`
      });
      STATE.toastType = 'ok';
      STATE.toastMsg = `Movimiento guardado: ${kg} kg (${bodega.nombre}: ${bodega.stock_kg} kg).`;
    } else {
      const mapSitio = {
        ceba: { abrev: 'CB', label: 'ceba' },
        precebos: { abrev: 'PB', label: 'precebos' },
        reemplazos: { abrev: 'CR', label: 'reemplazos' },
        destetos: { abrev: 'DT', label: 'destetos' }
      };
      const next = mapSitio[opt];
      corral.sitio = next.label;
      corral.abrev = next.abrev;
      DB.logs.unshift({
        id: Date.now(),
        corral_id: corral.id,
        grupo: 'Programación / Sitios',
        accion: GROUPS_CONFIG.sitios.options.find((o) => o.id === opt).num,
        detalle: `Fecha ${fd.get('fecha')}${fd.get('peso') ? ' · ' + fd.get('peso') + ' kg' : ''}${fd.get('nota') ? ' · ' + fd.get('nota') : ''}`,
        usuario: STATE.user.nombre,
        fecha: `Hoy ${nowStr}`
      });
      STATE.toastType = 'ok';
      STATE.toastMsg = `Sitio actualizado a ${next.label} (${next.abrev}).`;
    }

    STORE.saveDB(DB);
    STATE.activeOption = null;
    renderTopMeta();
    renderFarms();
    renderModules();
    renderCorralModal();
  }

  function renderCorralModal() {
    const backdrop = document.getElementById('corralModalBackdrop');
    if (STATE.modalCorralId === null) {
      backdrop.classList.remove('open');
      return;
    }

    const corral = DB.corrales.find((c) => c.id === STATE.modalCorralId);
    if (!corral) return;
    const mod = DB.modulos.find((m) => m.id === corral.modulo_id);
    const granja = getGranja(mod.granja_id);

    backdrop.classList.add('open');
    document.getElementById('modalCorralTitle').textContent = `${granja.id} · ${mod.codigo} · ${corral.codigo}`;
    document.getElementById('modalCorralSub').innerHTML =
      `Lote <strong>${corral.lote}</strong> · Saldo actual: <strong>${corral.saldo} cerdos</strong> (${corral.sitio})`;

    const mobileTabsHtml = Object.keys(GROUPS_CONFIG).map((key) => `
      <button type="button" class="cat-tab ${STATE.activeGroup === key ? 'active' : ''}" data-cat-tab="${key}">
        ${GROUPS_CONFIG[key].label}
      </button>
    `).join('');

    const groups3ColHtml = Object.keys(GROUPS_CONFIG).map((key) => {
      const grp = GROUPS_CONFIG[key];
      const optsHtml = grp.options.map((opt) => {
        const isActive = STATE.activeGroup === key && STATE.activeOption === opt.id;
        return `
          <button type="button" class="subopt-btn ${isActive ? 'active' : ''}" data-grp="${key}" data-opt="${opt.id}">
            <span>${opt.num}</span>
            <span>›</span>
          </button>
        `;
      }).join('');

      return `
        <div class="group-box ${STATE.activeGroup === key ? 'mobile-active' : ''}">
          <h4 class="group-box-title">${grp.label}</h4>
          <div class="group-opts-list">${optsHtml}</div>
        </div>
      `;
    }).join('');

    const toastHtml = STATE.toastMsg
      ? `<div class="toast-msg ${STATE.toastType === 'err' ? 'err' : 'ok'}">${STATE.toastMsg}</div>`
      : '';

    const formHtml = buildCorralForm(corral, granja);
    const logs = DB.logs.filter((l) => l.corral_id === corral.id);
    const logsHtml = logs.length
      ? logs.map((l) => `
          <div class="log-item">
            <div class="log-head"><span>${l.grupo} · ${l.accion}</span><span>${l.fecha}</span></div>
            <div class="log-meta">${l.detalle} — ${l.usuario}</div>
          </div>
        `).join('')
      : '<div class="log-meta">Sin movimientos registrados en este corral.</div>';

    const scrollEl = document.getElementById('modalCorralScroll');
    scrollEl.innerHTML = `
      ${toastHtml}
      <div class="mobile-cat-tabs">${mobileTabsHtml}</div>
      <div class="groups-3col">${groups3ColHtml}</div>
      ${formHtml}

      <details class="mob-accordion">
        <summary><span>Datos técnicos del corral</span><span>▾</span></summary>
        <div class="acc-body">
          <div class="tech-row"><span>Tipo de piso</span><strong>${corral.piso}</strong></div>
          <div class="tech-row"><span>Comedero</span><strong>${corral.comedero}</strong></div>
          <div class="tech-row"><span>Capacidad</span><strong>${corral.capacidad} cerdos</strong></div>
          <div class="tech-row"><span>Estado actual</span><strong>${corral.saldo <= 30 ? 'Saldo <=30' : corral.estado}</strong></div>
        </div>
      </details>

      <details class="mob-accordion">
        <summary><span>Historial (${logs.length})</span><span>▾</span></summary>
        <div class="acc-body">${logsHtml}</div>
      </details>
    `;

    scrollEl.querySelectorAll('[data-cat-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        STATE.activeGroup = btn.getAttribute('data-cat-tab');
        STATE.activeOption = null;
        STATE.toastMsg = '';
        renderCorralModal();
      });
    });

    scrollEl.querySelectorAll('[data-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const grp = btn.getAttribute('data-grp');
        const opt = btn.getAttribute('data-opt');
        if (STATE.activeGroup === grp && STATE.activeOption === opt) {
          STATE.activeOption = null;
        } else {
          STATE.activeGroup = grp;
          STATE.activeOption = opt;
        }
        STATE.toastMsg = '';
        renderCorralModal();
      });
    });

    const form = document.getElementById('corralActionForm');
    if (form) {
      form.addEventListener('submit', handleActionSubmit);
    }
  }

  function closeModal() {
    STATE.modalCorralId = null;
    STATE.activeOption = null;
    STATE.toastMsg = '';
    renderCorralModal();
  }

  function renderAll() {
    syncBodyLevelClass();
    renderTopMeta();
    renderSubbar();
    renderFarms();
    renderModules();
    renderCorralModal();
  }

  document.getElementById('btnToggleAllModules').addEventListener('click', () => {
    const mods = getModulosByGranja(STATE.selectedGranjaId);
    const allOpen = mods.every((m) => STATE.openModules[m.id]);
    mods.forEach((m) => {
      STATE.openModules[m.id] = !allOpen;
    });
    renderModules();
    renderSubbar();
  });

  document.getElementById('btnResetDemo').addEventListener('click', () => {
    DB = STORE.resetDB();
    try {
      localStorage.removeItem(INSTALL_HIDDEN_KEY);
    } catch (_e) {}
    STATE.openModules = {};
    STATE.modalCorralId = null;
    STATE.activeOption = null;
    STATE.toastMsg = '';
    closeInstallHelpModal();
    renderAll();
    updateInstallButtonVisibility(true);
    showDemoFeedback('Demo restablecida. La opción Descargar App está disponible de nuevo.');
  });

  document.getElementById('btnLogout').addEventListener('click', () => {
    STORE.clearSession();
    window.location.href = '/index.html';
  });

  document.getElementById('btnCloseCorralModal').addEventListener('click', closeModal);
  document.getElementById('corralModalBackdrop').addEventListener('click', (e) => {
    if (e.target.id === 'corralModalBackdrop') closeModal();
  });

  const btnCloseInstallModal = document.getElementById('btnCloseInstallModal');
  const btnAcceptInstallInfo = document.getElementById('btnAcceptInstallInfo');
  const btnHideInstallBtn = document.getElementById('btnHideInstallBtn');

  if (btnCloseInstallModal) btnCloseInstallModal.addEventListener('click', closeInstallHelpModal);
  if (btnAcceptInstallInfo) btnAcceptInstallInfo.addEventListener('click', closeInstallHelpModal);
  if (installModalBackdrop) {
    installModalBackdrop.addEventListener('click', (e) => {
      if (e.target.id === 'installModalBackdrop') closeInstallHelpModal();
    });
  }
  if (btnHideInstallBtn) {
    btnHideInstallBtn.addEventListener('click', () => {
      try {
        localStorage.setItem(INSTALL_HIDDEN_KEY, '1');
      } catch (_e) {}
      if (btnInstalarPwaTop) btnInstalarPwaTop.style.display = 'none';
      closeInstallHelpModal();
    });
  }

  window.addEventListener('resize', renderSubbar);

  renderAll();
})();
