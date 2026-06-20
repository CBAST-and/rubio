import { initModalBackdropClose } from './modal.js';
import { initNavEvents, navigate } from './nav.js';
import { initCajaEvents } from './modules/caja.js';
import { initGomeriaEvents } from './modules/gomeria.js';
import { initRepuestosEvents } from './modules/repuestos.js';
import { initTallerEvents } from './modules/taller.js';
import { initGruaEvents } from './modules/grua.js';
import { initClientesEvents } from './modules/clientes.js';
import { initReportesEvents } from './modules/reportes.js';
import { confirmarCobroGrua } from './modules/grua.js';

// Inicializar todos los listeners de eventos
initModalBackdropClose();
initNavEvents();
initCajaEvents();
initGomeriaEvents();
initRepuestosEvents();
initTallerEvents();
initGruaEvents();
initClientesEvents();
initReportesEvents();

// El modal de cobro es compartido entre taller y grua.
// taller.js registra el listener del boton confirmar para su flujo,
// pero grua.js necesita interceptar cuando el contexto es 'grua'.
// Solucion: el listener de confirmarCobro en taller.js ya maneja ambos
// a traves de cobrandoId (taller) y cobrandoGruaId (grua). Como cobrar-grua
// setea un data-context="grua" en el boton, lo revisamos aqui.
document.getElementById('btn-confirmar-cobro').addEventListener('click', (e) => {
  if (e.target.dataset.context === 'grua') {
    e.stopImmediatePropagation();
    confirmarCobroGrua();
    e.target.dataset.context = '';
  }
}, true); // capture: true para que corra antes del listener de taller.js

// Mostrar la pagina de inicio
navigate('resumen');

// ─── PWA: Registrar Service Worker ───────────────────────────
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('Service Worker no se pudo registrar:', err);
    });
  });
}