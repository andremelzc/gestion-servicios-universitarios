// Formato numérico es-PE para los indicadores del dashboard.
export const SIN_DATO = '—';

const formateador = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 });

export function esNumero(valor) {
  return typeof valor === 'number' && Number.isFinite(valor);
}

/** Número en es-PE con un decimal como máximo; "—" si no hay dato (null, undefined o no numérico). */
export function formatNumero(valor) {
  if (!esNumero(valor)) return SIN_DATO;
  return formateador.format(valor);
}

const MESES_CORTOS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

/**
 * Etiqueta del eje de una serie de tendencia a partir del `inicio` (`yyyy-MM-dd`) de cada punto:
 * `03/10` por día, `Sem. 28/09` por semana (la semana que empieza ese día) y `oct 2026` por mes.
 */
export function etiquetaPunto(inicio, granularidad = 'dia') {
  const [anio, mes, dia] = String(inicio).split('-');
  if (granularidad === 'mes') return `${MESES_CORTOS[Number(mes) - 1]} ${anio}`;
  const fecha = `${dia}/${mes}`;
  return granularidad === 'semana' ? `Sem. ${fecha}` : fecha;
}
