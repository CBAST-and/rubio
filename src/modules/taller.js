import { DB, save, fmt, fmtFecha, hoy } from '../db.js';
import { toast } from '../toast.js';
import { openModal, closeModal } from '../modal.js';
import { crearMovimientoCaja } from './caja.js';

export function pendientesTallerRowsHtml(lista) {
  if (lista.length === 0) return '<tr><td colspan="8" style="text-align:center;padding:20px;color:var(--text3);">Sin registros pendientes.</td></tr>';
  return lista.map((p) => `<tr>
    <td class="td-main">${p.producto}${p.notas ? `<br><span style="font-size:11px;color:var(--text3);">${p.notas}</span>` : ''}</td>
    <td>${p.cantidad} ${p.unidad}</td>
    <td>${fmtFecha(p.fecha)}</td>
    <td>${p.vehiculo || '—'}</td>
    <td style="font-size:12px;">${p.quien || '—'}</td>
    <td style="font-weight:700;color:${p.estado === 'pendiente' ? 'var(--red)' : 'var(--green)'};">${fmt(p.monto)}</td>
    <td><span class="pill ${p.estado === 'pendiente' ? 'pill-danger' : 'pill-ok'}">${p.estado === 'pendiente' ? 'Pendiente' : 'Cobrado'}</span></td>
    <td style="display:flex;gap:4px;flex-wrap:wrap;">
      ${p.estado === 'pendiente' ? `<button class="btn btn-sm btn-primary" data-action="cobrar-pendiente" data-id="${p.id}">Cobrar</button>` : ''}
      <button class="btn btn-sm btn-danger" data-action="eliminar-pendiente" data-id="${p.id}">Eliminar</button>
    </td>
  </tr>`).join('');
}

export function renderTaller(filtro = '') {
  const badge = document.getElementById('badge-taller');
  if (badge) badge.textContent = DB.pendientesTaller.filter((p) => p.estado === 'pendiente').length;
  let lista = DB.pendientesTaller;
  if (filtro) { const f = filtro.toLowerCase(); lista = lista.filter((p) => p.producto.toLowerCase().includes(f) || (p.vehiculo || '').toLowerCase().includes(f) || (p.quien || '').toLowerCase().includes(f)); }
  document.getElementById('tbody-taller').innerHTML = pendientesTallerRowsHtml(lista);
}

function poblarSelectRepuestos() {
  document.getElementById('pt-producto').innerHTML = '<option value="">Seleccionar producto...</option>' +
    DB.repuestos.map((r) => `<option value="${r.id}" data-precio="${r.precio}" data-unidad="${r.unidad}" data-stock="${r.stock}">${r.nombre} — Stock: ${r.stock} ${r.unidad} — ${fmt(r.precio)}/${r.unidad}</option>`).join('');
  actualizarHintTaller();
}

function actualizarHintTaller() {
  const sel = document.getElementById('pt-producto');
  const opt = sel.options[sel.selectedIndex];
  const precio = parseFloat(opt?.dataset?.precio) || 0;
  const stock = parseInt(opt?.dataset?.stock) || 0;
  const unidad = opt?.dataset?.unidad || '';
  const cant = parseInt(document.getElementById('pt-cantidad').value) || 1;
  document.getElementById('pt-monto').value = precio * cant || '';
  const hint = document.getElementById('pt-stock-hint');
  if (opt?.value) { hint.textContent = `Stock disponible: ${stock} ${unidad}`; hint.className = cant > stock ? 'form-hint danger' : 'form-hint'; }
  else hint.textContent = '';
}

function guardarPendienteTaller() {
  const sel = document.getElementById('pt-producto');
  const prodId = parseInt(sel.value);
  const prod = DB.repuestos.find((r) => r.id === prodId);
  if (!prod) { toast('Selecciona un producto'); return; }
  const cantidad = parseInt(document.getElementById('pt-cantidad').value) || 1;
  if (cantidad > prod.stock) { toast(`Stock insuficiente (disponible: ${prod.stock})`); return; }
  const monto = parseFloat(document.getElementById('pt-monto').value) || 0;
  const vehiculo = document.getElementById('pt-vehiculo').value.trim();
  const quien = document.getElementById('pt-quien').value.trim();
  const notas = document.getElementById('pt-notas').value.trim();
  prod.stock -= cantidad;
  DB.pendientesTaller.push({ id: DB.nextId.pendientesTaller++, producto: prod.nombre, productId: prod.id, cantidad, unidad: prod.unidad, vehiculo, quien, monto, fecha: hoy(), notas, estado: 'pendiente', cajaId: null });
  save(); closeModal('modal-pendiente-taller');
  ['pt-producto','pt-cantidad','pt-monto','pt-vehiculo','pt-quien','pt-notas'].forEach((id) => { const el = document.getElementById(id); if (el) el.value = id === 'pt-cantidad' ? '1' : ''; });
  renderTaller(); toast('Toma registrada — stock descontado');
}

let cobrandoId = null;

export function marcarCobrado(id) {
  const p = DB.pendientesTaller.find((x) => x.id === id);
  if (!p || p.estado !== 'pendiente') return;
  cobrandoId = id;
  document.getElementById('cobrar-concepto').value = `${p.producto} x${p.cantidad} — ${p.vehiculo || 'vehiculo s/d'}`;
  document.getElementById('cobrar-monto').value = p.monto;
  document.getElementById('cobrar-pago').value = 'efectivo';
  document.getElementById('cobrar-mixto-fields').style.display = 'none';
  openModal('modal-cobrar');
}

function confirmarCobro() {
  if (!cobrandoId) return;
  const p = DB.pendientesTaller.find((x) => x.id === cobrandoId);
  if (!p) return;
  const monto = parseFloat(document.getElementById('cobrar-monto').value) || 0;
  const pago = document.getElementById('cobrar-pago').value;
  let efectivo = monto, transferencia = 0;
  if (pago === 'transferencia') { efectivo = 0; transferencia = monto; }
  if (pago === 'mixto') { efectivo = parseFloat(document.getElementById('cobrar-efectivo').value) || 0; transferencia = parseFloat(document.getElementById('cobrar-transferencia').value) || 0; }
  const entrada = crearMovimientoCaja({ cliente: p.vehiculo || '', area: 'taller', concepto: `${p.producto} x${p.cantidad}${p.notas ? ' — ' + p.notas : ''}`, items: [], pago, efectivo, transferencia, total: monto, origen: 'taller-pendiente' });
  p.estado = 'cobrado'; p.cajaId = entrada.id;
  save(); closeModal('modal-cobrar'); cobrandoId = null;
  renderTaller();
  const repPend = document.getElementById('tbody-pendientes-rep');
  if (repPend) import('./repuestos.js').then((m) => m.renderPendientesRep());
  import('../nav.js').then((m) => m.refreshCurrentPage());
  toast('Cobro registrado en caja');
}

export function eliminarPendiente(id) {
  if (!confirm('¿Eliminar este registro? El stock no se repondra automaticamente.')) return;
  DB.pendientesTaller = DB.pendientesTaller.filter((p) => p.id !== id);
  save(); renderTaller();
  const repPend = document.getElementById('tbody-pendientes-rep');
  if (repPend) import('./repuestos.js').then((m) => m.renderPendientesRep());
  toast('Registro eliminado');
}

export function initTallerEvents() {
  document.getElementById('buscar-taller').addEventListener('input', (e) => renderTaller(e.target.value));
  document.getElementById('btn-nueva-toma').addEventListener('click', () => { poblarSelectRepuestos(); openModal('modal-pendiente-taller'); });
  document.getElementById('close-modal-pendiente-taller').addEventListener('click', () => closeModal('modal-pendiente-taller'));
  document.getElementById('cancel-modal-pendiente-taller').addEventListener('click', () => closeModal('modal-pendiente-taller'));
  document.getElementById('btn-guardar-pendiente-taller').addEventListener('click', guardarPendienteTaller);
  document.getElementById('pt-producto').addEventListener('change', actualizarHintTaller);
  document.getElementById('pt-cantidad').addEventListener('input', actualizarHintTaller);
  document.getElementById('close-modal-cobrar').addEventListener('click', () => closeModal('modal-cobrar'));
  document.getElementById('cancel-modal-cobrar').addEventListener('click', () => closeModal('modal-cobrar'));
  document.getElementById('btn-confirmar-cobro').addEventListener('click', confirmarCobro);
  document.getElementById('cobrar-pago').addEventListener('change', (e) => { document.getElementById('cobrar-mixto-fields').style.display = e.target.value === 'mixto' ? 'block' : 'none'; });
  document.getElementById('tbody-taller').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const id = parseInt(btn.dataset.id);
    if (btn.dataset.action === 'cobrar-pendiente') marcarCobrado(id);
    if (btn.dataset.action === 'eliminar-pendiente') eliminarPendiente(id);
  });
}
