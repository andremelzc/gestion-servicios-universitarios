// Utilidades compartidas por los gráficos del dashboard.
// Los colores salen de los tokens de UX §2.1 (estado, éxito, advertencia, peligro),
// nunca de la paleta por defecto de la librería ni de hex sueltos (AUD-20).

import {
  COLOR_NEUTRO,
  colorEstado,
  etiquetaEstado,
  etiquetaPrioridad,
  normalizar,
} from '../../components/ui/catalogos.js';

// Etiquetas y color de estado viven en `components/ui/catalogos.js` (los comparten EstadoBadge y PrioridadTag).
export { COLOR_NEUTRO, colorEstado, etiquetaEstado, etiquetaPrioridad };

// Colores como `var(--token, respaldo)` de `styles/tokens.css` (AUD-20): un atributo SVG `fill` o
// `stroke` acepta `var()`, así que los gráficos siguen al sistema de diseño y no a hex sueltos. El
// respaldo es el valor del token por si la hoja de estilos no cargó.
const token = (nombre, respaldo) => `var(${nombre}, ${respaldo})`;

export const COLOR_PRIMARIO = token('--color-primary', '#1d4ed8');
export const COLOR_TEXTO = token('--color-text', '#111827');
export const COLOR_TEXTO_SUAVE = token('--color-text-muted', '#4b5563');
export const COLOR_SUPERFICIE = token('--color-surface', '#ffffff');

const COLOR_EXITO = token('--color-success', '#047857');
const COLOR_ADVERTENCIA = token('--color-warning', '#b45309');
const COLOR_PELIGRO = token('--color-danger', '#b91c1c');

// Paleta categórica (series sin color semántico); cicla si hay más categorías.
const PALETA_CATEGORIAS = [
  COLOR_PRIMARIO,
  COLOR_EXITO,
  COLOR_ADVERTENCIA,
  token('--color-chart-violeta', '#7c3aed'),
  COLOR_PELIGRO,
  token('--color-chart-cian', '#0e7490'),
  token('--color-chart-rosa', '#be185d'),
  COLOR_TEXTO_SUAVE,
];

// Prioridad: éxito (baja) → primario (media) → advertencia (alta) → peligro (crítica).
const COLORES_PRIORIDAD = {
  BAJA: COLOR_EXITO,
  MEDIA: COLOR_PRIMARIO,
  ALTA: COLOR_ADVERTENCIA,
  CRITICA: COLOR_PELIGRO,
};

const formateadorValor = new Intl.NumberFormat('es-PE');
const formateadorPorcentaje = new Intl.NumberFormat('es-PE', {
  maximumFractionDigits: 1,
});

export function totalDatos(datos) {
  return (datos ?? []).reduce((suma, d) => suma + (d.valor ?? 0), 0);
}

/** Porcentaje con un decimal; 0 si el total es 0 (misma regla que RN-11). */
export function porcentaje(valor, total) {
  if (!total) return 0;
  return Math.round((valor / total) * 1000) / 10;
}

export function formatValor(valor) {
  return formateadorValor.format(valor);
}

export function formatPorcentaje(valor) {
  return `${formateadorPorcentaje.format(valor)} %`;
}

/**
 * Colores para `cantidad` categorías, en orden. La paleta cicla, pero se evita que
 * dos colores contiguos coincidan, incluida la última con la primera (dona circular).
 */
export function coloresCategorias(cantidad) {
  const colores = [];
  for (let i = 0; i < cantidad; i++) {
    let indice = i % PALETA_CATEGORIAS.length;
    if (i === cantidad - 1 && i > 0 && PALETA_CATEGORIAS[indice] === colores[0]) {
      indice = (indice + 1) % PALETA_CATEGORIAS.length;
    }
    colores.push(PALETA_CATEGORIAS[indice]);
  }
  return colores;
}

export function colorPrioridad(nombre) {
  return COLORES_PRIORIDAD[normalizar(nombre)] ?? COLOR_NEUTRO;
}

export function ordenarPorValorDesc(datos) {
  return [...(datos ?? [])].sort((a, b) => b.valor - a.valor);
}
