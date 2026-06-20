import { DB, save, fmt, hoy } from '../db.js';
import { toast } from '../toast.js';
import { openModal, closeModal } from '../modal.js';

const UNIT_SHORT = { cuarto: 'cto', galon: 'gal', litro: 'L', unidad: 'u.', par: 'par' };

const TIPOS_POR_AREA = {
  gomeria: [
    { value: 'goma', label: 'Goma (inventario)' },
    { value: 'aro', label: 'Aro (inventario)' },
    { value: 'aro_recibido', label: 'Aro recibido de cliente (rebaja)' },
    { value: 'servicio', label: 'Servicio — parche, montaje...' },
    { value: 'manual', label: 'Otro monto' },
  ],
  repuestos: [
    { value: 'repuesto', label: 'Producto (inventario)' },
    { value: 'manual', label: 'Otro monto' },
  ],
  taller: [{ value: 'manual', label: 'Mano de obra / monto' }],
  grua: [{ value: 'manual', label: 'Cobro de grua' }],
};

let cart = [];
let cartArea = 'gomeria';
let cajaFiltro = '';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function catalogFor(tipo) {
  switch (tipo) {
    case 'goma': return DB.gomas.map((g) => ({ id: g.id, nombre: `${g.medida}${g.marca ? ' ' + g.marca : ''}`, label: `${g.medida}${g.marca ? ' ' + g.marca : ''} — Stock: ${g.stock}`, precio: g.precio, unidad: null, stock: g.stock }));
    case 'aro': return DB.aros.map((a) => ({ id: a.id, nombre: `Aro ${a.medida}`, label: `Aro ${a.medida} (${a.origen === 'cliente' ? 'de cliente' : 'propio'}) — Stock: ${a.cantidad}`, precio: a.precio, unidad: null, stock: a.cantidad }));
    case 'servicio': return DB.serviciosGoma.map((s) => ({ id: s.id, nombre: s.nombre, label: s.nombre, precio: s.precio, unidad: null, stock: Infinity }));
    case 'repuesto': return DB.repuestos.map((r) => ({ id: r.id, nombre: r.nombre, label: `${r.nombre} — Stock: ${r.stock} ${UNIT_SHORT[r.unidad] || r.unidad}`, precio: r.precio, unidad: r.unidad, stock: r.stock }));
    default: return [];
  }
}

function computeSubtotal(item) {
  const raw = (item.precioUnit || 0) * (item.cantidad || 0);
  return item.tipo === 'aro_recibido' ? -raw : raw;
}

function blankItem(tipo) {
  return { tipo, refId: null, nombre: '', cantidad: 1, precioUnit: 0, precioCatalogo: 0, unidad: null, subtotal: 0 };
}

function cartRowHtml(item, idx) {
  const tipoOpts = (TIPOS_POR_AREA[cartArea] || TIPOS_POR_AREA.gomeria)
    .map((t) => `<option value="${t.value}" ${t.value === item.tipo ? 'selected' : ''}>${esc(t.label)}</option>`).join('');

  let productoCell;
  if (item.tipo === 'manual' || item.tipo === 'aro_recibido') {
    const ph = item.tipo === 'aro_recibido' ? 'Descripcion del aro recibido' : 'Descripcion';
    productoCell = `<input class="form-input" data-idx="${idx}" data-field="nombre" placeholder="${ph}" value="${esc(item.nombre)}">`;
  } else {
    const catalog = catalogFor(item.tipo);
    const opts = ['<option value="">Seleccionar...</option>'].concat(catalog.map((c) => `<option value="${c.id}" ${c.id === item.refId ? 'selected' : ''}>${esc(c.label)}</option>`)).join('');
    productoCell = `<select class="form-select" data-idx="${idx}" data-field="producto">${opts}</select>`;
  }

  let stockHint = '';
  if (['goma', 'aro', 'repuesto'].includes(item.tipo) && item.refId) {
    const prod = catalogFor(item.tipo).find((c) => c.id === item.refId);
    if (prod && item.cantidad > prod.stock) stockHint = `<div class="form-hint danger">Solo hay ${prod.stock} en stock</div>`;
  }

  const subtotalLabel = (item.tipo === 'aro_recibido' ? '−' : '') + fmt(Math.abs(item.subtotal || 0));
  return `<div class="cart-row" data-idx="${idx}">
    <select class="form-select" data-idx="${idx}" data-field="tipo">${tipoOpts}</select>
    <div>${productoCell}${stockHint}</div>
    <input class="form-input" type="number" min="0" step="1" data-idx="${idx}" data-field="cantidad" value="${item.cantidad}">
    <input class="form-input" type="number" min="0" data-idx="${idx}" data-field="precio" value="${item.precioUnit}">
    <span class="cart-subtotal">${subtotalLabel}</span>
    <button type="button" class="cart-remove" data-idx="${idx}" data-field="remove" title="Quitar">✕</button>
  </div>`;
}

function renderCajaItems() {
  const wrap = document.getElementById('caja-items-list');
  wrap.innerHTML = cart.length === 0
    ? '<div class="cart-empty">Sin articulos. Usa los botones de abajo para agregar.</div>'
    : cart.map((item, idx) => cartRowHtml(item, idx)).join('');
  updateTotals();
}

function updateTotals() {
  const total = cart.reduce((s, i) => s + (i.subtotal || 0), 0);
  document.getElementById('caja-total-monto').value = total > 0 ? total : '';
  calcMixto();
}

function toggleMixto() {
  const v = document.getElementById('caja-pago').value;
  document.getElementById('mixto-fields').style.display = v === 'mixto' ? 'block' : 'none';
  calcMixto();
}

function calcMixto() {
  if (document.getElementById('caja-pago').value !== 'mixto') return;
  const total = parseFloat(document.getElementById('caja-total-monto').value) || 0;
  const ef = parseFloat(document.getElementById('caja-efectivo').value) || 0;
  const tr = parseFloat(document.getElementById('caja-transferencia').value) || 0;
  const diff = total - ef - tr;
  const el = document.getElementById('mixto-check');
  el.innerHTML = total > 0
    ? (Math.abs(diff) < 1 ? '<span style="color:var(--green);">Los montos cuadran</span>' : `<span style="color:var(--amber);">Diferencia sin asignar: ${fmt(Math.abs(diff))}</span>`)
    : '';
}

function abrirModalCaja() {
  cart = [];
  cartArea = 'gomeria';
  ['caja-cliente','caja-efectivo','caja-transferencia','caja-total-monto'].forEach((id) => { document.getElementById(id).value = ''; });
  document.getElementById('caja-area').value = 'gomeria';
  document.getElementById('caja-pago').value = 'efectivo';
  document.getElementById('mixto-fields').style.display = 'none';
  document.getElementById('mixto-check').innerHTML = '';
  renderCajaItems();
  openModal('modal-caja');
}

function onCajaAreaChange(e) { cartArea = e.target.value; cart = []; renderCajaItems(); }

function agregarItemCaja() {
  const tipos = TIPOS_POR_AREA[cartArea] || TIPOS_POR_AREA.gomeria;
  const primero = tipos.find((t) => t.value !== 'manual') || tipos[0];
  cart.push(blankItem(primero.value));
  renderCajaItems();
}

function agregarItemManual() { cart.push(blankItem('manual')); renderCajaItems(); }

function onCartChange(e) {
  const idx = e.target.dataset.idx !== undefined ? parseInt(e.target.dataset.idx) : null;
  const field = e.target.dataset.field;
  if (idx === null || !field || !cart[idx]) return;
  const item = cart[idx];
  if (field === 'tipo') { Object.assign(item, blankItem(e.target.value)); renderCajaItems(); return; }
  if (field === 'producto') {
    const id = parseInt(e.target.value) || null;
    const prod = id ? catalogFor(item.tipo).find((c) => c.id === id) : null;
    item.refId = id; item.nombre = prod ? prod.nombre : '';
    item.precioUnit = prod ? prod.precio : 0; item.precioCatalogo = prod ? prod.precio : 0;
    item.unidad = prod ? prod.unidad : null; item.subtotal = computeSubtotal(item);
    renderCajaItems(); return;
  }
  if (field === 'nombre') { item.nombre = e.target.value; return; }
  if (field === 'cantidad') { item.cantidad = parseFloat(e.target.value) || 0; item.subtotal = computeSubtotal(item); renderCajaItems(); return; }
  if (field === 'precio') { item.precioUnit = parseFloat(e.target.value) || 0; item.subtotal = computeSubtotal(item); renderCajaItems(); }
}

function onCartClick(e) {
  const btn = e.target.closest('[data-field="remove"]');
  if (!btn) return;
  cart.splice(parseInt(btn.dataset.idx), 1);
  renderCajaItems();
}

function guardarCaja() {
  const total = cart.reduce((s, i) => s + (i.subtotal || 0), 0);
  if (cart.length === 0 || total <= 0) { toast('Agrega al menos un articulo con monto mayor a cero'); return; }
  for (const item of cart) {
    if (['goma','aro','repuesto'].includes(item.tipo)) {
      if (!item.refId) { toast('Selecciona un producto en cada linea'); return; }
      const prod = catalogFor(item.tipo).find((c) => c.id === item.refId);
      if (!prod || item.cantidad <= 0 || item.cantidad > prod.stock) { toast(`Stock insuficiente: ${prod?.nombre || 'producto'}`); return; }
    }
    if ((item.tipo === 'aro_recibido' || item.tipo === 'manual') && !item.nombre.trim()) { toast('Describe cada articulo manual o aro recibido'); return; }
  }
  const pago = document.getElementById('caja-pago').value;
  let efectivo = total, transferencia = 0;
  if (pago === 'transferencia') { efectivo = 0; transferencia = total; }
  if (pago === 'mixto') { efectivo = parseFloat(document.getElementById('caja-efectivo').value) || 0; transferencia = parseFloat(document.getElementById('caja-transferencia').value) || 0; }

  cart.forEach((item) => {
    if (item.tipo === 'goma') { const g = DB.gomas.find((x) => x.id === item.refId); if (g) g.stock -= item.cantidad; }
    else if (item.tipo === 'aro') { const a = DB.aros.find((x) => x.id === item.refId); if (a) a.cantidad -= item.cantidad; }
    else if (item.tipo === 'repuesto') { const r = DB.repuestos.find((x) => x.id === item.refId); if (r) r.stock -= item.cantidad; }
    else if (item.tipo === 'aro_recibido') { DB.aros.push({ id: DB.nextId.aros++, medida: item.nombre, origen: 'cliente', cantidad: item.cantidad, precio: 0, notas: 'Recibido como parte de pago' }); item.creaAroId = DB.nextId.aros - 1; }
  });

  const concepto = cart.map((i) => `${i.nombre || 'Monto'}${i.cantidad > 1 ? ' x' + i.cantidad : ''}`).join(' + ');
  DB.caja.push({ id: DB.nextId.caja++, fecha: hoy(), cliente: document.getElementById('caja-cliente').value.trim(), area: document.getElementById('caja-area').value, concepto, total, pago, efectivo, transferencia, origen: null, items: cart.map((i) => ({ ...i })) });
  save();
  closeModal('modal-caja');
  toast('Cobro registrado');
  import('../nav.js').then((m) => m.refreshCurrentPage());
}

function eliminarCaja(id) {
  if (!confirm('¿Eliminar este movimiento? El inventario se repondra automaticamente.')) return;
  const entry = DB.caja.find((c) => c.id === id);
  if (!entry) return;
  (entry.items || []).forEach((item) => {
    if (item.tipo === 'goma') { const g = DB.gomas.find((x) => x.id === item.refId); if (g) g.stock += item.cantidad; }
    else if (item.tipo === 'aro') { const a = DB.aros.find((x) => x.id === item.refId); if (a) a.cantidad += item.cantidad; }
    else if (item.tipo === 'repuesto') { const r = DB.repuestos.find((x) => x.id === item.refId); if (r) r.stock += item.cantidad; }
    else if (item.tipo === 'aro_recibido' && item.creaAroId) { DB.aros = DB.aros.filter((a) => a.id !== item.creaAroId); }
  });
  const pendT = DB.pendientesTaller.find((p) => p.cajaId === id);
  if (pendT) { pendT.estado = 'pendiente'; pendT.cajaId = null; }
  const gr = DB.grua.find((g) => g.cajaId === id);
  if (gr) { gr.estado = 'pendiente'; gr.cajaId = null; gr.pago = 'pendiente'; }
  DB.caja = DB.caja.filter((c) => c.id !== id);
  save(); renderCaja(); toast('Movimiento eliminado');
}

export function renderCaja() {
  const cajaHoy = DB.caja.filter((c) => c.fecha === hoy() && (!cajaFiltro || c.pago === cajaFiltro));
  const total = cajaHoy.reduce((s, c) => s + c.total, 0);
  const ef = cajaHoy.reduce((s, c) => s + c.efectivo, 0);
  const tr = cajaHoy.reduce((s, c) => s + c.transferencia, 0);
  document.getElementById('metrics-caja').innerHTML = `
    <div class="metric accent-yellow"><div class="metric-label">Total hoy</div><div class="metric-value metric-yellow">${fmt(total)}</div></div>
    <div class="metric"><div class="metric-label">Efectivo</div><div class="metric-value">${fmt(ef)}</div><div class="metric-sub metric-up">En caja</div></div>
    <div class="metric"><div class="metric-label">Transferencia</div><div class="metric-value">${fmt(tr)}</div><div class="metric-sub">En banco</div></div>
    <div class="metric"><div class="metric-label">Movimientos</div><div class="metric-value">${cajaHoy.length}</div></div>`;
  document.getElementById('caja-list').innerHTML = cajaHoy.length === 0
    ? '<div style="text-align:center;padding:24px;color:var(--text3);">Sin movimientos hoy. Registra el primer cobro.</div>'
    : cajaHoy.map((c) => {
        const bg = c.pago === 'efectivo' ? 'var(--green-lt)' : c.pago === 'transferencia' ? 'var(--blue-lt)' : 'var(--purple-lt)';
        const fg = c.pago === 'efectivo' ? '#4ADE80' : c.pago === 'transferencia' ? '#66A3FF' : 'var(--purple)';
        const pill = c.pago === 'efectivo' ? 'pill-ok' : c.pago === 'transferencia' ? 'pill-blue' : 'pill-purple';
        const mixto = c.pago === 'mixto' ? ` — Ef: ${fmt(c.efectivo)} + Tr: ${fmt(c.transferencia)}` : '';
        return `<div class="caja-row">
          <div class="caja-avatar" style="background:${bg};color:${fg};">${(c.cliente || '?')[0].toUpperCase()}</div>
          <div class="caja-info">
            <div class="caja-name">${c.cliente || 'Sin nombre'} <span style="font-size:11px;font-weight:400;color:var(--text3);">· ${c.area}</span></div>
            <div class="caja-detail">${c.concepto}${mixto}</div>
          </div>
          <span class="pill ${pill}">${c.pago}</span>
          <div class="caja-amount">${fmt(c.total)}</div>
          <button class="btn btn-sm btn-danger" data-action="eliminar-caja" data-id="${c.id}">Eliminar</button>
        </div>`;
      }).join('');
  document.getElementById('caja-total').textContent = fmt(total);
  document.getElementById('caja-desglose').textContent = `Efectivo: ${fmt(ef)} · Transferencia: ${fmt(tr)}`;
}

export function crearMovimientoCaja({ cliente = '', area, concepto, items = [], pago, efectivo, transferencia, total, origen = null }) {
  const entry = { id: DB.nextId.caja++, fecha: hoy(), cliente, area, concepto, total, pago, efectivo, transferencia, origen, items };
  DB.caja.push(entry);
  save();
  return entry;
}

export function initCajaEvents() {
  document.getElementById('btn-registrar-cobro').addEventListener('click', abrirModalCaja);
  document.getElementById('close-modal-caja').addEventListener('click', () => closeModal('modal-caja'));
  document.getElementById('cancel-modal-caja').addEventListener('click', () => closeModal('modal-caja'));
  document.getElementById('btn-guardar-caja').addEventListener('click', guardarCaja);
  document.getElementById('caja-area').addEventListener('change', onCajaAreaChange);
  document.getElementById('btn-add-item').addEventListener('click', agregarItemCaja);
  document.getElementById('btn-add-manual').addEventListener('click', agregarItemManual);
  document.getElementById('caja-pago').addEventListener('change', toggleMixto);
  document.getElementById('caja-efectivo').addEventListener('input', calcMixto);
  document.getElementById('caja-transferencia').addEventListener('input', calcMixto);
  const itemsList = document.getElementById('caja-items-list');
  itemsList.addEventListener('change', onCartChange);
  itemsList.addEventListener('input', onCartChange);
  itemsList.addEventListener('click', onCartClick);
  document.getElementById('caja-filtro-pago').addEventListener('change', (e) => { cajaFiltro = e.target.value; renderCaja(); });
  document.getElementById('caja-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action="eliminar-caja"]');
    if (btn) eliminarCaja(parseInt(btn.dataset.id));
  });
}
