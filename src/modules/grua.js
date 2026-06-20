import { DB, save, fmt, fmtFecha, hoy } from '../db.js';
import { toast } from '../toast.js';
import { openModal, closeModal } from '../modal.js';
import { crearMovimientoCaja } from './caja.js';

export function renderGrua(filtro = '') {
  const badge = document.getElementById('badge-grua');
  if (badge) badge.textContent = DB.grua.filter((g) => g.estado === 'pendiente').length;
  let lista = DB.grua;
  if (filtro) { const f = filtro.toLowerCase(); lista = lista.filter((g) => (g.vehiculo || '').toLowerCase().includes(f) || (g.cliente || '').toLowerCase().includes(f)); }
  document.getElementById('tbody-grua').innerHTML = lista.length === 0
    ? '<tr><td colspan="7" style="text-align:center;padding:20px;color:var(--text3);">Sin servicios de grua registrados.</td></tr>'
    : lista.map((g) => `<tr>
      <td>${fmtFecha(g.fecha)}</td>
      <td class="td-main">${g.vehiculo}<br><span style="font-size:11px;color:var(--text3);">${g.cliente || '—'}</span></td>
      <td>${g.destino || '—'}</td>
      <td>${fmt(g.combustible)}</td>
      <td style="font-weight:700;color:var(--yellow);">${fmt(g.cobro)}</td>
      <td><span class="pill ${g.estado === 'pendiente' ? 'pill-danger' : g.pago === 'efectivo' ? 'pill-ok' : 'pill-blue'}">${g.estado === 'pendiente' ? 'Pendiente' : g.pago}</span></td>
      <td style="display:flex;gap:6px;flex-wrap:wrap;">
        ${g.estado === 'pendiente' ? `<button class="btn btn-sm btn-primary" data-action="cobrar-grua" data-id="${g.id}">Cobrar</button>` : ''}
        <button class="btn btn-sm btn-danger" data-action="eliminar-grua" data-id="${g.id}">Eliminar</button>
      </td>
    </tr>`).join('');
}

function guardarGrua() {
  const vehiculo = document.getElementById('grua-vehiculo').value.trim();
  const cliente = document.getElementById('grua-cliente').value.trim();
  const destino = document.getElementById('grua-destino').value.trim();
  const combustible = parseFloat(document.getElementById('grua-combustible').value) || 0;
  const cobro = parseFloat(document.getElementById('grua-cobro').value) || 0;
  const pago = document.getElementById('grua-pago').value;
  const notas = document.getElementById('grua-notas').value.trim();
  if (!vehiculo) { toast('Ingresa el vehiculo'); return; }

  const entry = { id: DB.nextId.grua++, fecha: hoy(), vehiculo, cliente, destino, combustible, cobro, pago, notas, estado: pago === 'pendiente' ? 'pendiente' : 'cobrado', cajaId: null };
  DB.grua.push(entry);

  if (pago !== 'pendiente' && cobro > 0) {
    let efectivo = cobro, transferencia = 0;
    if (pago === 'transferencia') { efectivo = 0; transferencia = cobro; }
    const mov = crearMovimientoCaja({ cliente, area: 'grua', concepto: `Grua — ${vehiculo} a ${destino || 'destino s/d'}`, items: [], pago, efectivo, transferencia, total: cobro, origen: 'grua' });
    entry.cajaId = mov.id;
  }

  save(); closeModal('modal-grua');
  ['grua-vehiculo','grua-cliente','grua-destino','grua-combustible','grua-cobro','grua-notas'].forEach((id) => { document.getElementById(id).value = ''; });
  document.getElementById('grua-pago').value = 'efectivo';
  renderGrua(); toast('Servicio de grua registrado');
}

let cobrandoGruaId = null;

function cobrarGrua(id) {
  const g = DB.grua.find((x) => x.id === id);
  if (!g || g.estado !== 'pendiente') return;
  cobrandoGruaId = id;
  document.getElementById('cobrar-concepto').value = `Grua — ${g.vehiculo} a ${g.destino || 'destino s/d'}`;
  document.getElementById('cobrar-monto').value = g.cobro;
  document.getElementById('cobrar-pago').value = 'efectivo';
  document.getElementById('cobrar-mixto-fields').style.display = 'none';
  openModal('modal-cobrar');
  // Override del boton confirmar para el contexto de grua
  document.getElementById('btn-confirmar-cobro').dataset.context = 'grua';
}

export function confirmarCobroGrua() {
  if (!cobrandoGruaId) return;
  const g = DB.grua.find((x) => x.id === cobrandoGruaId);
  if (!g) return;
  const monto = parseFloat(document.getElementById('cobrar-monto').value) || 0;
  const pago = document.getElementById('cobrar-pago').value;
  let efectivo = monto, transferencia = 0;
  if (pago === 'transferencia') { efectivo = 0; transferencia = monto; }
  if (pago === 'mixto') { efectivo = parseFloat(document.getElementById('cobrar-efectivo').value) || 0; transferencia = parseFloat(document.getElementById('cobrar-transferencia').value) || 0; }
  const mov = crearMovimientoCaja({ cliente: g.cliente || '', area: 'grua', concepto: `Grua — ${g.vehiculo} a ${g.destino || 'destino s/d'}`, items: [], pago, efectivo, transferencia, total: monto, origen: 'grua' });
  g.estado = 'cobrado'; g.pago = pago; g.cajaId = mov.id;
  save(); closeModal('modal-cobrar'); cobrandoGruaId = null;
  renderGrua(); import('../nav.js').then((m) => m.refreshCurrentPage());
  toast('Cobro de grua registrado en caja');
}

function eliminarGrua(id) {
  if (!confirm('¿Eliminar este servicio?')) return;
  DB.grua = DB.grua.filter((g) => g.id !== id);
  save(); renderGrua(); toast('Eliminado');
}

export function initGruaEvents() {
  document.getElementById('buscar-grua').addEventListener('input', (e) => renderGrua(e.target.value));
  document.getElementById('btn-nuevo-grua').addEventListener('click', () => openModal('modal-grua'));
  document.getElementById('close-modal-grua').addEventListener('click', () => closeModal('modal-grua'));
  document.getElementById('cancel-modal-grua').addEventListener('click', () => closeModal('modal-grua'));
  document.getElementById('btn-guardar-grua').addEventListener('click', guardarGrua);
  document.getElementById('tbody-grua').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const id = parseInt(btn.dataset.id);
    if (btn.dataset.action === 'cobrar-grua') cobrarGrua(id);
    if (btn.dataset.action === 'eliminar-grua') eliminarGrua(id);
  });
}
