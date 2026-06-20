import { DB, save, fmt } from '../db.js';
import { toast } from '../toast.js';
import { openModal, closeModal } from '../modal.js';

let editingGomaId = null;
let editingAroId = null;
let editingServicioId = null;

const G_TABS = ['goma-gomas', 'goma-aros', 'goma-servicios'];

export function showGTab(shortId, btn) {
  G_TABS.forEach((t) => {
    const el = document.getElementById('tab-' + t);
    if (el) el.style.display = (t === shortId) ? 'block' : 'none';
  });
  document.querySelectorAll('#page-gomeria .tab-btn').forEach((b) => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
}

export function renderGomas(filtro = '') {
  const lista = filtro
    ? DB.gomas.filter((g) => g.medida.toLowerCase().includes(filtro.toLowerCase()) || (g.marca || '').toLowerCase().includes(filtro.toLowerCase()))
    : DB.gomas;
  document.getElementById('tbody-gomas').innerHTML = lista.length === 0
    ? '<tr><td colspan="7" style="text-align:center;padding:20px;color:var(--text3);">Sin gomas registradas.</td></tr>'
    : lista.map((g) => `<tr>
      <td class="td-main">${g.medida}</td>
      <td>${g.marca || '—'}</td>
      <td><span style="font-weight:700;color:${g.stock <= g.min ? 'var(--red)' : 'var(--text)'};">${g.stock}</span> ${g.stock <= g.min ? '<span class="pill pill-danger">Bajo</span>' : (g.stock <= g.min * 2 ? '<span class="pill pill-warn">Poco</span>' : '')}</td>
      <td><span class="precio-badge">${fmt(g.precio)}</span></td>
      <td>${g.min}</td>
      <td style="font-size:12px;color:var(--text3);">${g.notas || '—'}</td>
      <td style="display:flex;gap:6px;flex-wrap:wrap;">
        <button class="btn btn-sm btn-blue" data-action="editar-goma" data-id="${g.id}">Editar</button>
        <button class="btn btn-sm btn-danger" data-action="eliminar-goma" data-id="${g.id}">Eliminar</button>
      </td>
    </tr>`).join('');
}

function abrirModalGoma(id = null) {
  editingGomaId = id;
  if (id) {
    const g = DB.gomas.find((x) => x.id === id);
    document.getElementById('modal-goma-title').textContent = 'Editar goma';
    document.getElementById('goma-medida').value = g.medida;
    document.getElementById('goma-marca').value = g.marca;
    document.getElementById('goma-stock').value = g.stock;
    document.getElementById('goma-precio').value = g.precio;
    document.getElementById('goma-min').value = g.min;
    document.getElementById('goma-notas').value = g.notas;
  } else {
    document.getElementById('modal-goma-title').textContent = 'Agregar goma';
    ['goma-medida','goma-marca','goma-stock','goma-precio','goma-notas'].forEach((id2) => { document.getElementById(id2).value = ''; });
    document.getElementById('goma-min').value = '2';
  }
  openModal('modal-goma');
}

function guardarGoma() {
  const medida = document.getElementById('goma-medida').value.trim();
  const marca = document.getElementById('goma-marca').value.trim();
  const stock = parseInt(document.getElementById('goma-stock').value) || 0;
  const precio = parseFloat(document.getElementById('goma-precio').value) || 0;
  const min = parseInt(document.getElementById('goma-min').value) || 2;
  const notas = document.getElementById('goma-notas').value.trim();
  if (!medida) { toast('Ingresa la medida'); return; }
  if (editingGomaId) {
    Object.assign(DB.gomas.find((x) => x.id === editingGomaId), { medida, marca, stock, precio, min, notas });
  } else {
    DB.gomas.push({ id: DB.nextId.gomas++, medida, marca, stock, precio, min, notas });
  }
  save(); closeModal('modal-goma'); renderGomas();
  toast(editingGomaId ? 'Goma actualizada' : 'Goma agregada');
  editingGomaId = null;
}

function eliminarGoma(id) {
  if (!confirm('¿Eliminar esta goma?')) return;
  DB.gomas = DB.gomas.filter((g) => g.id !== id);
  save(); renderGomas(); toast('Goma eliminada');
}

export function renderAros(filtro = '') {
  const lista = filtro ? DB.aros.filter((a) => a.medida.toLowerCase().includes(filtro.toLowerCase())) : DB.aros;
  document.getElementById('tbody-aros').innerHTML = lista.length === 0
    ? '<tr><td colspan="6" style="text-align:center;padding:20px;color:var(--text3);">Sin aros registrados.</td></tr>'
    : lista.map((a) => `<tr>
      <td class="td-main">${a.medida}</td>
      <td><span class="pill ${a.origen === 'cliente' ? 'pill-purple' : 'pill-blue'}">${a.origen === 'cliente' ? 'De cliente' : 'Propio'}</span></td>
      <td>${a.cantidad}</td>
      <td><span class="precio-badge">${fmt(a.precio)}</span></td>
      <td style="font-size:12px;color:var(--text3);">${a.notas || '—'}</td>
      <td style="display:flex;gap:6px;">
        <button class="btn btn-sm btn-blue" data-action="editar-aro" data-id="${a.id}">Editar</button>
        <button class="btn btn-sm btn-danger" data-action="eliminar-aro" data-id="${a.id}">Eliminar</button>
      </td>
    </tr>`).join('');
}

function abrirModalAro(id = null) {
  editingAroId = id;
  if (id) {
    const a = DB.aros.find((x) => x.id === id);
    document.getElementById('modal-aro-title').textContent = 'Editar aro';
    document.getElementById('aro-medida').value = a.medida;
    document.getElementById('aro-origen').value = a.origen;
    document.getElementById('aro-cantidad').value = a.cantidad;
    document.getElementById('aro-precio').value = a.precio;
    document.getElementById('aro-notas').value = a.notas;
  } else {
    document.getElementById('modal-aro-title').textContent = 'Agregar aro';
    document.getElementById('aro-medida').value = '';
    document.getElementById('aro-origen').value = 'propio';
    document.getElementById('aro-cantidad').value = '4';
    document.getElementById('aro-precio').value = '';
    document.getElementById('aro-notas').value = '';
  }
  openModal('modal-aro');
}

function guardarAro() {
  const medida = document.getElementById('aro-medida').value.trim();
  const origen = document.getElementById('aro-origen').value;
  const cantidad = parseInt(document.getElementById('aro-cantidad').value) || 4;
  const precio = parseFloat(document.getElementById('aro-precio').value) || 0;
  const notas = document.getElementById('aro-notas').value.trim();
  if (!medida) { toast('Ingresa la medida'); return; }
  if (editingAroId) {
    Object.assign(DB.aros.find((x) => x.id === editingAroId), { medida, origen, cantidad, precio, notas });
  } else {
    DB.aros.push({ id: DB.nextId.aros++, medida, origen, cantidad, precio, notas });
  }
  save(); closeModal('modal-aro'); renderAros();
  toast(editingAroId ? 'Aro actualizado' : 'Aro agregado');
  editingAroId = null;
}

function eliminarAro(id) {
  if (!confirm('¿Eliminar este aro?')) return;
  DB.aros = DB.aros.filter((a) => a.id !== id);
  save(); renderAros(); toast('Aro eliminado');
}

export function renderServiciosGoma() {
  document.getElementById('tbody-servicios-goma').innerHTML = DB.serviciosGoma.length === 0
    ? '<tr><td colspan="3" style="text-align:center;padding:20px;color:var(--text3);">Sin servicios.</td></tr>'
    : DB.serviciosGoma.map((s) => `<tr>
      <td class="td-main">${s.nombre}</td>
      <td><span class="precio-badge">${fmt(s.precio)}</span></td>
      <td style="display:flex;gap:6px;">
        <button class="btn btn-sm btn-blue" data-action="editar-servicio-goma" data-id="${s.id}">Editar</button>
        <button class="btn btn-sm btn-danger" data-action="eliminar-servicio-goma" data-id="${s.id}">Eliminar</button>
      </td>
    </tr>`).join('');
}

function abrirModalServicioGoma(id = null) {
  editingServicioId = id;
  if (id) {
    const s = DB.serviciosGoma.find((x) => x.id === id);
    document.getElementById('modal-sg-title').textContent = 'Editar servicio';
    document.getElementById('sg-tipo').value = s.tipo;
    document.getElementById('sg-otro-group').style.display = s.tipo === 'otro' ? 'block' : 'none';
    document.getElementById('sg-otro-nombre').value = s.nombre;
    document.getElementById('sg-precio').value = s.precio;
  } else {
    document.getElementById('modal-sg-title').textContent = 'Agregar servicio';
    document.getElementById('sg-tipo').value = 'parche';
    document.getElementById('sg-otro-group').style.display = 'none';
    document.getElementById('sg-otro-nombre').value = '';
    document.getElementById('sg-precio').value = '';
  }
  openModal('modal-servicio-goma');
}

function guardarServicioGoma() {
  const tipo = document.getElementById('sg-tipo').value;
  const nombre = tipo === 'otro'
    ? document.getElementById('sg-otro-nombre').value.trim()
    : ({ parche: 'Parche', tarugo: 'Tarugo', montaje: 'Montaje de goma', balanceo: 'Balanceo' }[tipo] || tipo);
  const precio = parseFloat(document.getElementById('sg-precio').value) || 0;
  if (!nombre) { toast('Ingresa el nombre'); return; }
  if (editingServicioId) {
    Object.assign(DB.serviciosGoma.find((x) => x.id === editingServicioId), { tipo, nombre, precio });
  } else {
    DB.serviciosGoma.push({ id: DB.nextId.serviciosGoma++, tipo, nombre, precio });
  }
  save(); closeModal('modal-servicio-goma'); renderServiciosGoma();
  toast(editingServicioId ? 'Servicio actualizado' : 'Servicio agregado');
  editingServicioId = null;
}

function eliminarServicioGoma(id) {
  if (!confirm('¿Eliminar este servicio?')) return;
  DB.serviciosGoma = DB.serviciosGoma.filter((s) => s.id !== id);
  save(); renderServiciosGoma(); toast('Servicio eliminado');
}

export function initGomeriaEvents() {
  document.querySelectorAll('#page-gomeria [data-gtab]').forEach((btn) => {
    btn.addEventListener('click', () => showGTab(btn.dataset.gtab, btn));
  });
  document.getElementById('buscar-gomas').addEventListener('input', (e) => renderGomas(e.target.value));
  document.getElementById('btn-nueva-goma').addEventListener('click', () => abrirModalGoma());
  document.getElementById('close-modal-goma').addEventListener('click', () => closeModal('modal-goma'));
  document.getElementById('cancel-modal-goma').addEventListener('click', () => closeModal('modal-goma'));
  document.getElementById('btn-guardar-goma').addEventListener('click', guardarGoma);
  document.getElementById('tbody-gomas').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const id = parseInt(btn.dataset.id);
    if (btn.dataset.action === 'editar-goma') abrirModalGoma(id);
    if (btn.dataset.action === 'eliminar-goma') eliminarGoma(id);
  });
  document.getElementById('buscar-aros').addEventListener('input', (e) => renderAros(e.target.value));
  document.getElementById('btn-nuevo-aro').addEventListener('click', () => abrirModalAro());
  document.getElementById('close-modal-aro').addEventListener('click', () => closeModal('modal-aro'));
  document.getElementById('cancel-modal-aro').addEventListener('click', () => closeModal('modal-aro'));
  document.getElementById('btn-guardar-aro').addEventListener('click', guardarAro);
  document.getElementById('tbody-aros').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const id = parseInt(btn.dataset.id);
    if (btn.dataset.action === 'editar-aro') abrirModalAro(id);
    if (btn.dataset.action === 'eliminar-aro') eliminarAro(id);
  });
  document.getElementById('sg-tipo').addEventListener('change', (e) => {
    document.getElementById('sg-otro-group').style.display = e.target.value === 'otro' ? 'block' : 'none';
  });
  document.getElementById('btn-nuevo-servicio-goma').addEventListener('click', () => abrirModalServicioGoma());
  document.getElementById('close-modal-servicio-goma').addEventListener('click', () => closeModal('modal-servicio-goma'));
  document.getElementById('cancel-modal-servicio-goma').addEventListener('click', () => closeModal('modal-servicio-goma'));
  document.getElementById('btn-guardar-servicio-goma').addEventListener('click', guardarServicioGoma);
  document.getElementById('tbody-servicios-goma').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const id = parseInt(btn.dataset.id);
    if (btn.dataset.action === 'editar-servicio-goma') abrirModalServicioGoma(id);
    if (btn.dataset.action === 'eliminar-servicio-goma') eliminarServicioGoma(id);
  });
}

export function renderGomeriaPage() {
  renderGomas(); renderAros(); renderServiciosGoma();
}
