import { renderResumen } from './modules/resumen.js';
import { renderCaja } from './modules/caja.js';
import { renderGomeriaPage } from './modules/gomeria.js';
import { renderRepuestosPage } from './modules/repuestos.js';
import { renderTaller } from './modules/taller.js';
import { renderGrua } from './modules/grua.js';
import { renderClientes } from './modules/clientes.js';
import { renderReportesPage } from './modules/reportes.js';
import { fmtFechaLarga, hoy } from './db.js';

const PAGE_NAMES = {
  resumen: 'Resumen', caja: 'Caja del dia', gomeria: 'Gomeria',
  repuestos: 'Repuestos', taller: 'Taller', grua: 'Grua',
  clientes: 'Clientes', reportes: 'Reportes',
};

const RENDER_FNS = {
  resumen: renderResumen,
  caja: renderCaja,
  gomeria: renderGomeriaPage,
  repuestos: renderRepuestosPage,
  taller: renderTaller,
  grua: renderGrua,
  clientes: renderClientes,
  reportes: renderReportesPage,
};

let currentPage = 'resumen';

export function navigate(page) {
  document.querySelectorAll('.page').forEach((p) => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach((n) => n.classList.remove('active'));
  const pageEl = document.getElementById('page-' + page);
  if (pageEl) pageEl.classList.add('active');
  const navEl = document.querySelector(`.nav-item[data-page="${page}"]`);
  if (navEl) navEl.classList.add('active');
  document.getElementById('topbar-title').textContent = PAGE_NAMES[page] || page;
  document.getElementById('topbar-date').textContent = new Date().toLocaleDateString('es-DO', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  currentPage = page;
  if (RENDER_FNS[page]) RENDER_FNS[page]();
  closeSidebar();
}

export function refreshCurrentPage() {
  if (RENDER_FNS[currentPage]) RENDER_FNS[currentPage]();
  // Always refresh resumen badge too
  if (currentPage !== 'resumen') {
    const badge = document.getElementById('badge-taller');
    const pends = (window.__DB || { pendientesTaller: [] });
    // Badge is updated inside renderTaller / renderResumen, so just call it directly if accessible
    import('./db.js').then((m) => {
      const count = m.DB.pendientesTaller.filter((p) => p.estado === 'pendiente').length;
      const el = document.getElementById('badge-taller');
      if (el) el.textContent = count;
      const el2 = document.getElementById('badge-grua');
      if (el2) el2.textContent = m.DB.grua.filter((g) => g.estado === 'pendiente').length;
    });
  }
}

export function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('overlay').classList.toggle('open');
}

export function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('overlay').classList.remove('open');
}

export function initNavEvents() {
  // Nav items
  document.querySelectorAll('.nav-item[data-page]').forEach((item) => {
    item.addEventListener('click', () => navigate(item.dataset.page));
  });
  // data-goto buttons (e.g. "Ver ->" in resumen cards)
  document.querySelectorAll('[data-goto]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.goto));
  });
  // Hamburger menu
  document.getElementById('btn-menu').addEventListener('click', toggleSidebar);
  // Overlay click closes sidebar
  document.getElementById('overlay').addEventListener('click', closeSidebar);
}
