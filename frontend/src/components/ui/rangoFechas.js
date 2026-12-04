// Lógica pura del selector de periodo (ADR-015): fechas `yyyy-MM-dd` inclusivas en la zona
// America/Lima. "Hoy" sale de `Intl.DateTimeFormat` con esa zona, nunca de la hora del equipo.

export const ZONA_LIMA = 'America/Lima';

/** Atajos con los días que retroceden desde hoy (el día actual cuenta): ADR-015, punto 4. */
export const ATAJOS = [
  { id: 'dia', etiqueta: 'Último día', dias: 1 },
  { id: 'semana', etiqueta: 'Última semana', dias: 7 },
  { id: 'mes', etiqueta: 'Último mes', dias: 30 },
];

export const PERSONALIZADO = 'personalizado';
export const SIN_PERIODO = { atajo: '', desde: '', hasta: '' };

const FORMATO_HOY = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA_LIMA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Día calendario actual en Lima como `yyyy-MM-dd`. `ahora` (Date) permite fijar el instante. */
export function hoyLima(ahora = new Date()) {
  return FORMATO_HOY.format(ahora);
}

export function esFechaIso(texto) {
  if (typeof texto !== 'string' || !FECHA_ISO.test(texto)) return false;
  const [anio, mes, dia] = texto.split('-').map(Number);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

/** Suma (o resta) días calendario a una fecha ISO, sin pasar por la zona del equipo. */
export function sumarDias(iso, dias) {
  const [anio, mes, dia] = iso.split('-').map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia + dias)).toISOString().slice(0, 10);
}

/** `{ atajo, desde, hasta }` de un atajo (`dia`, `semana`, `mes`) para el día `hoy`. */
export function rangoDeAtajo(atajo, hoy = hoyLima()) {
  const definicion = ATAJOS.find((a) => a.id === atajo);
  if (!definicion) return { ...SIN_PERIODO };
  return { atajo, desde: sumarDias(hoy, -(definicion.dias - 1)), hasta: hoy };
}

/** Error de un rango personalizado, o `null` si es válido (se admite un solo extremo). */
export function errorDeRango({ desde, hasta }) {
  if (desde && hasta && desde > hasta) {
    return 'La fecha inicial no puede ser posterior a la fecha final.';
  }
  return null;
}

function partes(iso) {
  const [anio, mes, dia] = iso.split('-').map(Number);
  return { anio, mes: MESES[mes - 1], dia };
}

/**
 * Texto del periodo activo: "1 al 7 de noviembre", "28 de octubre al 3 de noviembre", "7 de
 * noviembre", o con el año cuando el rango cruza de año. Sin fechas: "todas las fechas".
 */
export function describirPeriodo({ desde, hasta } = {}) {
  if (!esFechaIso(desde) && !esFechaIso(hasta)) return 'todas las fechas';
  if (!esFechaIso(hasta)) {
    const { dia, mes, anio } = partes(desde);
    return `desde el ${dia} de ${mes} de ${anio}`;
  }
  if (!esFechaIso(desde)) {
    const { dia, mes, anio } = partes(hasta);
    return `hasta el ${dia} de ${mes} de ${anio}`;
  }
  const a = partes(desde);
  const b = partes(hasta);
  if (desde === hasta) return `${b.dia} de ${b.mes}`;
  if (a.anio !== b.anio) {
    return `${a.dia} de ${a.mes} de ${a.anio} al ${b.dia} de ${b.mes} de ${b.anio}`;
  }
  if (a.mes !== b.mes) return `${a.dia} de ${a.mes} al ${b.dia} de ${b.mes}`;
  return `${a.dia} al ${b.dia} de ${b.mes}`;
}

/**
 * Nombres de los parámetros de URL de un periodo. Sin `prefijo` son `periodo`, `desde` y `hasta`;
 * con prefijo (`res`) son `resPeriodo`, `resDesde` y `resHasta`.
 */
export function clavesDePeriodo(prefijo = '') {
  if (!prefijo) return { periodo: 'periodo', desde: 'desde', hasta: 'hasta' };
  return { periodo: `${prefijo}Periodo`, desde: `${prefijo}Desde`, hasta: `${prefijo}Hasta` };
}

/**
 * Lee el periodo de la URL. `periodo` es un atajo (se recalcula con el día de hoy) o
 * `personalizado` con `desde`/`hasta`. Sin `periodo` pero con fechas, es personalizado; sin nada,
 * `porDefecto` (p. ej. `rangoDeAtajo('mes')` en el dashboard, o ningún periodo en las listas).
 * `prefijo` lee otro juego de parámetros (ver `clavesDePeriodo`).
 */
export function leerPeriodo(
  params,
  { porDefecto = SIN_PERIODO, hoy = hoyLima(), prefijo = '' } = {},
) {
  const claves = clavesDePeriodo(prefijo);
  const periodo = params.get(claves.periodo);
  if (ATAJOS.some((a) => a.id === periodo)) return rangoDeAtajo(periodo, hoy);
  const desde = esFechaIso(params.get(claves.desde)) ? params.get(claves.desde) : '';
  const hasta = esFechaIso(params.get(claves.hasta)) ? params.get(claves.hasta) : '';
  if ((desde || hasta) && !errorDeRango({ desde, hasta })) {
    return { atajo: PERSONALIZADO, desde, hasta };
  }
  return { ...porDefecto };
}

/** Escribe el periodo en la URL: un atajo solo guarda `periodo`; el personalizado, las fechas. */
export function escribirPeriodo(params, { atajo, desde, hasta }, prefijo = '') {
  const claves = clavesDePeriodo(prefijo);
  params.delete(claves.periodo);
  params.delete(claves.desde);
  params.delete(claves.hasta);
  if (ATAJOS.some((a) => a.id === atajo)) {
    params.set(claves.periodo, atajo);
  } else if (desde || hasta) {
    params.set(claves.periodo, PERSONALIZADO);
    if (desde) params.set(claves.desde, desde);
    if (hasta) params.set(claves.hasta, hasta);
  }
  return params;
}

/** Parámetros `desde`/`hasta` para el API (omite los vacíos). */
export function parametrosDePeriodo({ desde, hasta } = {}) {
  return { ...(desde ? { desde } : {}), ...(hasta ? { hasta } : {}) };
}
