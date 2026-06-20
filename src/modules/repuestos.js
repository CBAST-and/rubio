import { DB, save, fmt } from '../db.js';
import { toast } from '../toast.js';
import { openModal, closeModal } from '../modal.js';
import { pendientesTallerRowsHtml, marcarCobrado, eliminarPendiente } from './taller.js';

let editingRepuestoId = null;
const R_TABS = ['rep-inventario', 'rep-pendientes'];

export function showRTab(shortId, btn) {
  R_TABS.forEach((t) => { const el = document.getElementById('tab-' + t); if (el) el.style.display = (t === shortId) ? 'block' : 'none'; });
  document.querySelectorAll('#page-repuestos .tab-btn').forEach((b) => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  if (shortId === 'rep-pendientes') renderPendientesRep();
}

const unitLabel = { cuarto: 'cto', galon: 'gal', litro: 'L', unidad: 'u.', par: 'par' };

export function renderRepuestos(filtro = '') {
  const lista = filtro ? DB.repuestos.filter((r) => r.nombre.toLowerCase().includes(filtro.toLowerCase()) || r.categoria.toLowerCase().includes(filtro.toLowerCase())) : DB.repuestos;
  document.getElementById('tbody-repuestos').innerHTML = lista.length === 0
    ? '<tr><td colspan="7" style="text-align:center;padding:20px;color:var(--text3);">Sin productos.</td></tr>'
    : lista.map((r) => {
      let stockDisplay = `${r.stock} ${unitLabel[r.unidad] || r.unidad}`;
      if (r.unidad === 'cuarto' && r.stock >= 4) stockDisplay += ` <span style="color:var(--text3);font-size:11px;">(${Math.floor(r.stock / 4)} gal${r.stock % 4 ? '+' + (r.stock % 4) : ''})</span>`;
      return `<tr>
        <td class="td-main">${r.nombre}${r.notas ? `<br><span style="font-size:11px;color:var(--text3);">${r.notas}</span>` : ''}</td>
        <td><span class="pill pill-teal">${r.categoria}</span></td>
        <td style="font-size:12px;">${r.unidad === 'cuarto' ? 'Cuartos' : r.unidad === 'galon' ? 'Galones' : r.unidad}</td>
        <td><span style="font-weight:700;color:${r.stock <= r.min ? 'var(--red)' : 'var(--text)'};">${stockDisplay}</span> ${r.stock <= r.min ? '<span class="pill pill-danger">Bajo</span>' : ''}</td>
        <td><span class="precio-badge">${fmt(r.precio)}</span></td>
        <td>${r.min} ${unitLabel[r.unidad] || ''}</td>
        <td style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="btn btn-sm btn-blue" data-action="editar-repuesto" data-id="${r.id}">Editar</button>
          <button class="btn btn-sm btn-danger" data-action="eliminar-repuesto" data-id="${r.id}">Eliminar</button>
        </td>
      </tr>`;
    }).join('');
}

function updateStockHint() {
  const u = document.getElementById('rep-unidad').value;
  document.getElementById('rep-stock-hint').textContent = u === 'cuarto' ? '1 galon = 4 cuartos. Ingresa el total en cuartos.' : '';
}

function abrirModalRepuesto(id = null) {
  editingRepuestoId = id;
  if (id) {
    const r = DB.repuestos.find((x) => x.id === id);
    document.getElementById('modal-rep-title').textContent = 'Editar producto';
    document.getElementById('rep-nombre').value = r.nombre;
    document.getElementById('rep-categoria').value = r.categoria;
    document.getElementById('rep-unidad').value = r.unidad;
    document.getElementById('rep-stock').value = r.stock;
    document.getElementById('rep-precio').value = r.precio;
    document.getElementById('rep-costo').value = r.costo;
    document.getElementById('rep-min').value = r.min;
    document.getElementById('rep-notas').value = r.notas;
  } else {
    document.getElementById('modal-rep-title').textContent = 'Agregar producto';
    ['rep-nombre','rep-stock','rep-precio','rep-costo','rep-notas'].forEach((id2) => { document.getElementById(id2).value = ''; });
    document.getElementById('rep-min').value = '4';
    document.getElementById('rep-categoria').value = 'aceite';
    document.getElementById('rep-unidad').value = 'cuarto';
  }
  updateStockHint();
  openModal('modal-repuesto');
}

function guardarRepuesto() {
  const nombre = document.getElementById('rep-nombre').value.trim();
  const categoria = document.getElementById('rep-categoria').value;
  const unidad = document.getElementById('rep-unidad').value;
  const stock = parseInt(document.getElementById('rep-stock').value) || 0;
  const precio = parseFloat(document.getElementById('rep-precio').value) || 0;
  const costo = parseFloat(document.getElementById('rep-costo').value) || 0;
  const min = parseInt(document.getElementById('rep-min').value) || 4;
  const notas = document.getElementById('rep-notas').value.trim();
  if (!nombre) { toast('Ingresa el nombre del producto'); return; }
  if (editingRepuestoId) { Object.assign(DB.repuestos.find((x) => x.id === editingRepuestoId), { nombre, categoria, unidad, stock, precio, costo, min, notas }); }
  else { DB.repuestos.push({ id: DB.nextId.repuestos++, nombre, categoria, unidad, stock, precio, costo, min, notas }); }
  save(); closeModal('modal-repuesto'); renderRepuestos();
  toast(editingRepuestoId ? 'Producto actualizado' : 'Producto agregado');
  editingRepuestoId = null;
}

function eliminarRepuesto(id) {
  if (!confirm('¿Eliminar este producto?')) return;
  DB.repuestos = DB.repuestos.filter((r) => r.id !== id);
  save(); renderRepuestos(); toast('Producto eliminado');
}

export function renderPendientesRep() {
  const pends = DB.pendientesTaller;
  document.getElementById('badge-rep-pendientes').textContent = pends.filter((p) => p.estado === 'pendiente').length;
  document.getElementById('tbody-pendientes-rep').innerHTML = pendientesTallerRowsHtml(pends);
  document.getElementById('total-pendiente-rep').textContent = fmt(pends.filter((p) => p.estado === 'pendiente').reduce((s, p) => s + p.monto, 0));
}

export function initRepuestosEvents() {
  document.querySelectorAll('#page-repuestos [data-rtab]').forEach((btn) => { btn.addEventListener('click', () => showRTab(btn.dataset.rtab, btn)); });
  document.getElementById('buscar-repuestos').addEventListener('input', (e) => renderRepuestos(e.target.value));
  document.getElementById('btn-nuevo-repuesto').addEventListener('click', () => abrirModalRepuesto());
  document.getElementById('close-modal-repuesto').addEventListener('click', () => closeModal('modal-repuesto'));
  document.getElementById('cancel-modal-repuesto').addEventListener('click', () => closeModal('modal-repuesto'));
  document.getElementById('btn-guardar-repuesto').addEventListener('click', guardarRepuesto);
  document.getElementById('rep-categoria').addEventListener('change', () => { const cat = document.getElementById('rep-categoria').value; const u = document.getElementById('rep-unidad'); if (cat === 'aceite') u.value = 'cuarto'; else if (cat === 'refrigerante') u.value = 'galon'; else u.value = 'unidad'; updateStockHint(); });
  document.getElementById('rep-unidad').addEventListener('change', updateStockHint);
  document.getElementById('tbody-repuestos').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const id = parseInt(btn.dataset.id);
    if (btn.dataset.action === 'editar-repuesto') abrirModalRepuesto(id);
    if (btn.dataset.action === 'eliminar-repuesto') eliminarRepuesto(id);
  });
  document.getElementById('tbody-pendientes-rep').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const id = parseInt(btn.dataset.id);
    if (btn.dataset.action === 'cobrar-pendiente') marcarCobrado(id);
    if (btn.dataset.action === 'eliminar-pendiente') eliminarPendiente(id);
  });
}

export function renderRepuestosPage() { renderRepuestos(); renderPendientesRep(); }
