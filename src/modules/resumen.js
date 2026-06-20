import { DB, fmt, hoy } from '../db.js';

export function renderResumen() {
  const cajaHoy = DB.caja.filter((c) => c.fecha === hoy());
  const totalHoy = cajaHoy.reduce((s, c) => s + c.total, 0);
  const efHoy = cajaHoy.reduce((s, c) => s + c.efectivo, 0);
  const trHoy = cajaHoy.reduce((s, c) => s + c.transferencia, 0);
  const pends = DB.pendientesTaller.filter((p) => p.estado === 'pendiente');
  const pendTotal = pends.reduce((s, p) => s + p.monto, 0);

  document.getElementById('metrics-resumen').innerHTML = `
    <div class="metric accent-yellow"><div class="metric-label">Ventas hoy</div><div class="metric-value metric-yellow">${fmt(totalHoy)}</div><div class="metric-sub">${cajaHoy.length} movimiento(s)</div></div>
    <div class="metric"><div class="metric-label">Efectivo</div><div class="metric-value">${fmt(efHoy)}</div><div class="metric-sub metric-up">En caja fisica</div></div>
    <div class="metric"><div class="metric-label">Transferencia</div><div class="metric-value">${fmt(trHoy)}</div><div class="metric-sub">En banco</div></div>
    <div class="metric accent-red"><div class="metric-label">Pendiente taller</div><div class="metric-value metric-alert">${fmt(pendTotal)}</div><div class="metric-sub metric-alert">${pends.length} item(s)</div></div>`;

  const cajaList = document.getElementById('resumen-caja-list');
  if (cajaHoy.length === 0) {
    cajaList.innerHTML = '<div style="text-align:center;padding:20px;color:var(--text3);font-size:13px;">Sin movimientos hoy.</div>';
  } else {
    cajaList.innerHTML = cajaHoy.slice(-5).map((c) => {
      const bg = c.pago === 'efectivo' ? 'var(--green-lt)' : c.pago === 'transferencia' ? 'var(--blue-lt)' : 'var(--purple-lt)';
      const fg = c.pago === 'efectivo' ? '#4ADE80' : c.pago === 'transferencia' ? '#66A3FF' : 'var(--purple)';
      const pill = c.pago === 'efectivo' ? 'pill-ok' : c.pago === 'transferencia' ? 'pill-blue' : 'pill-purple';
      return `<div class="caja-row">
        <div class="caja-avatar" style="background:${bg};color:${fg};">${(c.cliente || '?')[0].toUpperCase()}</div>
        <div class="caja-info"><div class="caja-name">${c.cliente || 'Sin nombre'}</div><div class="caja-detail">${c.concepto}</div></div>
        <span class="pill ${pill}">${c.pago}</span>
        <div class="caja-amount">${fmt(c.total)}</div>
      </div>`;
    }).join('');
  }
  document.getElementById('resumen-total-dia').textContent = fmt(totalHoy);

  const pendList = document.getElementById('resumen-pendientes-list');
  if (pends.length === 0) {
    pendList.innerHTML = '<div style="text-align:center;padding:20px;color:var(--green);font-size:13px;">Sin pendientes.</div>';
  } else {
    pendList.innerHTML = pends.slice(0, 4).map((p) => `
      <div class="alert-item">
        <div class="alert-dot"></div>
        <div class="alert-body"><div class="alert-name">${p.producto} x${p.cantidad}</div><div class="alert-sub">${p.vehiculo || '—'}${p.quien ? ' · ' + p.quien : ''}</div></div>
        <div class="alert-amount">${fmt(p.monto)}</div>
      </div>`).join('');
  }
  document.getElementById('resumen-total-pendiente').textContent = fmt(pendTotal);

  const alertas = [...DB.gomas.filter((g) => g.stock <= g.min), ...DB.repuestos.filter((r) => r.stock <= r.min)];
  document.getElementById('resumen-alertas').innerHTML = alertas.length === 0
    ? '<div style="text-align:center;padding:16px;color:var(--green);font-size:13px;">Todo el inventario en niveles normales.</div>'
    : `<div class="grid3">${alertas.map((a) => `<div style="background:var(--red-lt);border:1px solid rgba(231,76,60,0.2);border-radius:var(--radius);padding:10px 12px;">
        <div style="font-size:11px;color:var(--text3);">${a.medida || a.nombre}</div>
        <div style="font-size:20px;font-weight:700;color:var(--red);font-family:'Barlow Condensed',sans-serif;">${a.stock} <span style="font-size:12px;">${a.unidad || 'unid.'}</span></div>
        <span class="pill pill-danger">Stock bajo (min. ${a.min})</span>
      </div>`).join('')}</div>`;

  const badge = document.getElementById('badge-taller');
  if (badge) badge.textContent = pends.length;
}
