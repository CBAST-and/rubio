import { DB, save } from '../db.js';
import { toast } from '../toast.js';
import { openModal, closeModal } from '../modal.js';

export function renderClientes(filtro = '') {
  const lista = filtro ? DB.clientes.filter((c) => c.nombre.toLowerCase().includes(filtro.toLowerCase())) : DB.clientes;
  document.getElementById('tbody-clientes').innerHTML = lista.length === 0
    ? '<tr><td colspan="4" style="text-align:center;padding:20px;color:var(--text3);">Sin clientes registrados.</td></tr>'
    : lista.map((c) => `<tr>
      <td class="td-main">${c.nombre}</td>
      <td>${c.telefono || '—'}</td>
      <td style="font-size:12px;color:var(--text3);">${c.notas || '—'}</td>
      <td><button class="btn btn-sm btn-danger" data-action="eliminar-cliente" data-id="${c.id}">Eliminar</button></td>
    </tr>`).join('');
}

function guardarCliente() {
  const nombre = document.getElementById('cli-nombre').value.trim();
  const telefono = document.getElementById('cli-telefono').value.trim();
  const notas = document.getElementById('cli-notas').value.trim();
  if (!nombre) { toast('Ingresa el nombre'); return; }
  DB.clientes.push({ id: DB.nextId.clientes++, nombre, telefono, notas });
  save(); closeModal('modal-cliente');
  ['cli-nombre','cli-telefono','cli-notas'].forEach((id) => { document.getElementById(id).value = ''; });
  renderClientes(); toast('Cliente agregado');
}

export function initClientesEvents() {
  document.getElementById('buscar-clientes').addEventListener('input', (e) => renderClientes(e.target.value));
  document.getElementById('btn-nuevo-cliente').addEventListener('click', () => openModal('modal-cliente'));
  document.getElementById('close-modal-cliente').addEventListener('click', () => closeModal('modal-cliente'));
  document.getElementById('cancel-modal-cliente').addEventListener('click', () => closeModal('modal-cliente'));
  document.getElementById('btn-guardar-cliente').addEventListener('click', guardarCliente);
  document.getElementById('tbody-clientes').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action="eliminar-cliente"]');
    if (!btn) return;
    if (!confirm('¿Eliminar este cliente?')) return;
    DB.clientes = DB.clientes.filter((c) => c.id !== parseInt(btn.dataset.id));
    save(); renderClientes(); toast('Cliente eliminado');
  });
}
