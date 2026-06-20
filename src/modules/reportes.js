import { DB, fmt } from '../db.js';

// ─── Semana Lu–Sa ─────────────────────────────────────────────
let semanaOffset = 0;

function getLunSab(offset = 0) {
  const hoyDate = new Date();
  const dow = hoyDate.getDay();
  const diasHastaLunes = dow === 0 ? 6 : dow - 1;
  const lunes = new Date(hoyDate);
  lunes.setDate(hoyDate.getDate() - diasHastaLunes + offset * 7);
  lunes.setHours(0, 0, 0, 0);
  const sabado = new Date(lunes);
  sabado.setDate(lunes.getDate() + 5);
  sabado.setHours(23, 59, 59, 999);
  return { lunes, sabado };
}

function isoDate(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function semanaLabel(lunes, sabado) {
  const opts = { day: '2-digit', month: 'short' };
  return `${lunes.toLocaleDateString('es-DO', opts)} — ${sabado.toLocaleDateString('es-DO', opts)}`;
}

function cajaDeSemana(lunes, sabado) {
  const desde = isoDate(lunes);
  const hasta = isoDate(sabado);
  return DB.caja.filter((c) => c.fecha >= desde && c.fecha <= hasta);
}

// ─── Configuración de comisiones ──────────────────────────────
// Persiste en localStorage. Se edita desde el panel visible en la UI.
const CONFIG_KEY = 'rubio_comision_config';

function loadConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) { /* ignore */ }
  return { empleados: 2, comisionPorGoma: 200, ratioServicios: 50 };
}

function saveConfig(cfg) {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
}

let config = loadConfig();

// ─── Cálculo de comisiones ────────────────────────────────────
// Solo aplica a la GOMERÍA:
//   Servicios (parche, tarugo, montaje, balanceo, etc.): ratio% del cobrado.
//   Gomas vendidas a precio de catálogo: comisionPorGoma × cantidad.
// El total bruto se divide entre el número de empleados.

function calcularComisiones(movimientos) {
  let totalServicios = 0;
  let gomasNormal = 0;
  let comisionGomas = 0;

  movimientos.forEach((c) => {
    if (c.area !== 'gomeria') return;

    (c.items || []).forEach((item) => {
      if (item.tipo === 'servicio' || item.tipo === 'manual') {
        totalServicios += item.subtotal || 0;
      }
      if (item.tipo === 'goma' && item.refId) {
        const aPrecioNormal = Math.abs((item.precioUnit || 0) - (item.precioCatalogo || 0)) < 1;
        if (aPrecioNormal) {
          gomasNormal += item.cantidad || 0;
          comisionGomas += (item.cantidad || 0) * config.comisionPorGoma;
        }
      }
    });
  });

  const ratio = config.ratioServicios / 100;
  const comisionServicios = totalServicios * ratio;
  const totalBruto = comisionServicios + comisionGomas;
  const porPersona = config.empleados > 0 ? totalBruto / config.empleados : totalBruto;

  return { totalServicios, comisionServicios, gomasNormal, comisionGomas, totalBruto, porPersona };
}

// ─── Panel de configuración ───────────────────────────────────
function renderConfigPanel() {
  const el = document.getElementById('config-comisiones');
  if (!el) return;

  el.innerHTML = `
    <div style="background:var(--surface2);border:1px solid var(--border);border-radius:var(--radius);padding:12px 16px;">
      <div style="font-size:11px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:0.07em;margin-bottom:10px;">
        Configuración de liquidación
      </div>
      <div style="display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap;">
        <div>
          <label class="form-label" style="margin-bottom:4px;">Empleados</label>
          <input id="cfg-empleados" type="number" min="1" max="20" value="${config.empleados}"
            class="form-input" style="width:80px;">
        </div>
        <div>
          <label class="form-label" style="margin-bottom:4px;">Comisión por goma (RD$)</label>
          <input id="cfg-comision-goma" type="number" min="0" value="${config.comisionPorGoma}"
            class="form-input" style="width:130px;">
        </div>
        <div>
          <label class="form-label" style="margin-bottom:4px;">% servicios para empleados</label>
          <input id="cfg-ratio" type="number" min="0" max="100" value="${config.ratioServicios}"
            class="form-input" style="width:80px;">
        </div>
        <button class="btn btn-primary" id="btn-guardar-config">Aplicar</button>
      </div>
    </div>`;

  document.getElementById('btn-guardar-config').addEventListener('click', () => {
    config = {
      empleados: Math.max(1, parseInt(document.getElementById('cfg-empleados').value) || 1),
      comisionPorGoma: parseFloat(document.getElementById('cfg-comision-goma').value) || 0,
      ratioServicios: Math.min(100, Math.max(0, parseFloat(document.getElementById('cfg-ratio').value) || 50)),
    };
    saveConfig(config);
    renderReporteSemanal();
  });
}

// ─── REPORTE DIARIO ───────────────────────────────────────────
export function renderReporteDiario() {
  const areas = ['gomeria', 'repuestos', 'taller', 'grua'];
  const nombres = { gomeria: 'Gomería', repuestos: 'Repuestos', taller: 'Taller', grua: 'Grúa' };
  const colores = { gomeria: 'var(--yellow)', repuestos: 'var(--teal)', taller: 'var(--amber)', grua: 'var(--purple)' };

  const totales = {};
  areas.forEach((a) => { totales[a] = DB.caja.filter((c) => c.area === a).reduce((s, c) => s + c.total, 0); });
  const max = Math.max(...Object.values(totales), 1);
  const totalGeneral = DB.caja.reduce((s, c) => s + c.total, 0);
  const ef = DB.caja.reduce((s, c) => s + c.efectivo, 0);
  const tr = DB.caja.reduce((s, c) => s + c.transferencia, 0);
  const pendTotal = DB.pendientesTaller.filter((p) => p.estado === 'pendiente').reduce((s, p) => s + p.monto, 0);

  document.getElementById('metrics-reportes').innerHTML = `
    <div class="metric accent-yellow"><div class="metric-label">Total acumulado</div><div class="metric-value metric-yellow">${fmt(totalGeneral)}</div></div>
    <div class="metric"><div class="metric-label">Efectivo total</div><div class="metric-value">${fmt(ef)}</div></div>
    <div class="metric"><div class="metric-label">Transferencias</div><div class="metric-value">${fmt(tr)}</div></div>
    <div class="metric accent-red"><div class="metric-label">Pendiente taller</div><div class="metric-value metric-alert">${fmt(pendTotal)}</div></div>`;

  document.getElementById('reporte-areas').innerHTML = areas.map((a) => `
    <div style="margin-bottom:14px;">
      <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px;">
        <span style="color:var(--text2);">${nombres[a]}</span>
        <span style="font-weight:700;color:${colores[a]};">${fmt(totales[a])}</span>
      </div>
      <div style="background:var(--surface2);border-radius:4px;height:8px;overflow:hidden;">
        <div style="background:${colores[a]};height:8px;border-radius:4px;width:${Math.round(totales[a] / max * 100)}%;transition:width 0.4s;"></div>
      </div>
    </div>`).join('');

  document.getElementById('reporte-mes').innerHTML = `
    <div style="display:flex;flex-direction:column;gap:10px;">
      <div class="metric"><div class="metric-label">Movimientos totales</div><div class="metric-value">${DB.caja.length}</div></div>
      <div class="metric"><div class="metric-label">Clientes registrados</div><div class="metric-value">${DB.clientes.length}</div></div>
      <div class="metric"><div class="metric-label">Gomas en inventario</div><div class="metric-value">${DB.gomas.reduce((s, g) => s + g.stock, 0)} unid.</div></div>
      <div class="metric"><div class="metric-label">Repuestos distintos</div><div class="metric-value">${DB.repuestos.length} productos</div></div>
    </div>`;
}

// ─── REPORTE SEMANAL ──────────────────────────────────────────
export function renderReporteSemanal() {
  const { lunes, sabado } = getLunSab(semanaOffset);
  document.getElementById('semana-label').textContent = semanaLabel(lunes, sabado);

  renderConfigPanel();

  const movs = cajaDeSemana(lunes, sabado);
  const totalSemana = movs.reduce((s, c) => s + c.total, 0);
  const ef = movs.reduce((s, c) => s + c.efectivo, 0);
  const tr = movs.reduce((s, c) => s + c.transferencia, 0);
  const com = calcularComisiones(movs);

  document.getElementById('metrics-semanal').innerHTML = `
    <div class="metric accent-yellow">
      <div class="metric-label">Total semana</div>
      <div class="metric-value metric-yellow">${fmt(totalSemana)}</div>
      <div class="metric-sub">${movs.length} movimiento(s)</div>
    </div>
    <div class="metric">
      <div class="metric-label">Efectivo</div>
      <div class="metric-value">${fmt(ef)}</div>
    </div>
    <div class="metric">
      <div class="metric-label">Transferencia</div>
      <div class="metric-value">${fmt(tr)}</div>
    </div>
    <div class="metric accent-yellow">
      <div class="metric-label">Por persona (÷${config.empleados})</div>
      <div class="metric-value metric-yellow">${fmt(com.porPersona)}</div>
      <div class="metric-sub">Bruto: ${fmt(com.totalBruto)}</div>
    </div>`;

  document.getElementById('semanal-detalle').innerHTML = `
    <div class="commission-line">
      <span class="lbl">Servicios de gomería cobrados</span>
      <span class="val">${fmt(com.totalServicios)}</span>
    </div>
    <div class="commission-line">
      <span class="lbl">${config.ratioServicios}% para empleados</span>
      <span class="val">${fmt(com.comisionServicios)}</span>
    </div>
    <div class="commission-line" style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border);">
      <span class="lbl">Gomas vendidas a precio normal</span>
      <span class="val">${com.gomasNormal} unid.</span>
    </div>
    <div class="commission-line">
      <span class="lbl">${fmt(config.comisionPorGoma)} por goma</span>
      <span class="val">${fmt(com.comisionGomas)}</span>
    </div>
    <div class="commission-line" style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border);">
      <span class="lbl">Total bruto</span>
      <span class="val">${fmt(com.totalBruto)}</span>
    </div>
    <div class="commission-final">
      <div class="commission-line">
        <span class="lbl" style="font-weight:700;color:var(--text);">
          Por persona (÷${config.empleados})
        </span>
        <span class="val" style="font-size:20px;color:var(--yellow);font-family:'Barlow Condensed',sans-serif;">
          ${fmt(com.porPersona)}
        </span>
      </div>
    </div>
    <div style="font-size:11px;color:var(--text3);margin-top:10px;">
      Incluye: parches, tarugos, montajes, balanceos y cualquier otro servicio registrado en Gomería.
      Las gomas aplican comisión solo si se vendieron al precio de catálogo sin modificar.
    </div>`;

  // Ventas por día Lu–Sa
  const dias = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(lunes);
    d.setDate(lunes.getDate() + i);
    const iso = isoDate(d);
    const nombre = d.toLocaleDateString('es-DO', { weekday: 'short', day: '2-digit' });
    const movsDia = movs.filter((c) => c.fecha === iso);
    const totalDia = movsDia.reduce((s, c) => s + c.total, 0);
    dias.push({ nombre, totalDia });
  }
  const maxDia = Math.max(...dias.map((d) => d.totalDia), 1);
  document.getElementById('semanal-dias').innerHTML = dias.map((d) => `
    <div style="margin-bottom:10px;">
      <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;">
        <span style="color:var(--text2);text-transform:capitalize;">${d.nombre}</span>
        <span style="font-weight:700;color:${d.totalDia > 0 ? 'var(--yellow)' : 'var(--text3)'};">
          ${d.totalDia > 0 ? fmt(d.totalDia) : '—'}
        </span>
      </div>
      <div style="background:var(--surface2);border-radius:4px;height:6px;overflow:hidden;">
        <div style="background:var(--yellow);height:6px;border-radius:4px;width:${Math.round(d.totalDia / maxDia * 100)}%;"></div>
      </div>
    </div>`).join('');
}

// ─── Tabs ─────────────────────────────────────────────────────
const REPO_TABS = ['repo-diario', 'repo-semanal'];

export function showRepoTab(shortId, btn) {
  REPO_TABS.forEach((t) => {
    const el = document.getElementById('tab-' + t);
    if (el) el.style.display = (t === shortId) ? 'block' : 'none';
  });
  document.querySelectorAll('#page-reportes .tab-btn').forEach((b) => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  if (shortId === 'repo-diario') renderReporteDiario();
  if (shortId === 'repo-semanal') renderReporteSemanal();
}

export function renderReportesPage() {
  renderReporteDiario();
}

export function initReportesEvents() {
  document.querySelectorAll('#page-reportes [data-repotab]').forEach((btn) => {
    btn.addEventListener('click', () => showRepoTab(btn.dataset.repotab, btn));
  });
  document.getElementById('btn-semana-prev').addEventListener('click', () => {
    semanaOffset--;
    renderReporteSemanal();
  });
  document.getElementById('btn-semana-next').addEventListener('click', () => {
    if (semanaOffset < 0) semanaOffset++;
    renderReporteSemanal();
  });
}