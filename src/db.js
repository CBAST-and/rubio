const DB_KEY = 'rubio_db_v3';

function seedDB() {
  return {
    gomas: [
      { id: 1, medida: '195/65R15', marca: 'Kumho', stock: 4, precio: 4500, min: 2, notas: '' },
      { id: 2, medida: '205/55R16', marca: 'Bridgestone', stock: 1, precio: 6200, min: 2, notas: '' },
      { id: 3, medida: '185/70R14', marca: 'Linglong', stock: 6, precio: 3800, min: 2, notas: 'Importada' },
    ],
    aros: [
      { id: 1, medida: '15" / 4x100', origen: 'propio', cantidad: 4, precio: 8000, notas: 'Nuevos aluminio' },
      { id: 2, medida: '14" / 4x108', origen: 'cliente', cantidad: 4, precio: 3500, notas: 'Usados' },
    ],
    serviciosGoma: [
      { id: 1, tipo: 'parche', nombre: 'Parche', precio: 150 },
      { id: 2, tipo: 'tarugo', nombre: 'Tarugo', precio: 200 },
      { id: 3, tipo: 'montaje', nombre: 'Montaje de goma', precio: 300 },
      { id: 4, tipo: 'balanceo', nombre: 'Balanceo', precio: 250 },
    ],
    repuestos: [
      { id: 1, nombre: 'Aceite Castrol 10W-40', categoria: 'aceite', unidad: 'cuarto', stock: 16, precio: 280, costo: 200, min: 8, notas: '' },
      { id: 2, nombre: 'Aceite Mobil 5W-30', categoria: 'aceite', unidad: 'cuarto', stock: 8, precio: 310, costo: 220, min: 8, notas: '' },
      { id: 3, nombre: 'Refrigerante verde', categoria: 'refrigerante', unidad: 'galon', stock: 5, precio: 650, costo: 450, min: 3, notas: '' },
      { id: 4, nombre: 'Liquido de frenos DOT4', categoria: 'frenos', unidad: 'unidad', stock: 8, precio: 400, costo: 280, min: 4, notas: '' },
      { id: 5, nombre: 'Filtro de aceite universal', categoria: 'filtro', unidad: 'unidad', stock: 3, precio: 350, costo: 220, min: 5, notas: '' },
    ],
    pendientesTaller: [
      { id: 1, producto: 'Aceite Castrol 10W-40', productId: 1, cantidad: 4, unidad: 'cuartos', vehiculo: 'Toyota Corolla 2018', quien: 'Pedro', monto: 1120, fecha: '2026-06-20', notas: 'Cambio de aceite', estado: 'pendiente', cajaId: null },
    ],
    caja: [],
    grua: [],
    clientes: [
      { id: 1, nombre: 'Carlos Mendez', telefono: '809-555-1234', notas: 'Toyota Corolla azul' },
    ],
    nextId: { gomas: 4, aros: 3, serviciosGoma: 5, repuestos: 6, pendientesTaller: 2, caja: 1, grua: 1, clientes: 2 },
  };
}

function loadDB() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.warn('No se pudo leer la base de datos, usando datos de ejemplo.', e);
  }
  return seedDB();
}

export const DB = loadDB();
export function save() { localStorage.setItem(DB_KEY, JSON.stringify(DB)); }

function pad(n) { return String(n).padStart(2, '0'); }

export function fmt(n) { return 'RD$' + Number(n || 0).toLocaleString('es-DO'); }

export function hoy() {
  const d = new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

export function fmtFecha(f) {
  if (!f) return '';
  return new Date(f + 'T12:00:00').toLocaleDateString('es-DO', { day: '2-digit', month: 'short' });
}

export function fmtFechaLarga(f) {
  if (!f) return '';
  return new Date(f + 'T12:00:00').toLocaleDateString('es-DO', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}
