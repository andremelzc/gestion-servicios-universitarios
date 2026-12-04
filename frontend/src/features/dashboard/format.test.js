import { describe, expect, it } from 'vitest';
import { SIN_DATO, etiquetaPunto, formatNumero } from './format.js';

describe('etiquetaPunto', () => {
  it('etiqueta cada punto de la tendencia según la granularidad', () => {
    expect(etiquetaPunto('2026-10-03', 'dia')).toBe('03/10');
    expect(etiquetaPunto('2026-10-03')).toBe('03/10');
    expect(etiquetaPunto('2026-09-28', 'semana')).toBe('Sem. 28/09');
    expect(etiquetaPunto('2026-10-01', 'mes')).toBe('oct 2026');
  });
});

describe('formatNumero', () => {
  it('[US-12 CA-1] formatea enteros con separador de miles es-PE', () => {
    expect(formatNumero(150)).toBe('150');
    expect(formatNumero(1500)).toBe('1,500');
  });

  it('[US-12 CA-1] conserva un decimal como máximo (70.5, 66.7)', () => {
    expect(formatNumero(70.5)).toBe('70.5');
    expect(formatNumero(66.666)).toBe('66.7');
  });

  it('[US-12 CA-11] devuelve "—" para null y undefined', () => {
    expect(SIN_DATO).toBe('—');
    expect(formatNumero(null)).toBe('—');
    expect(formatNumero(undefined)).toBe('—');
  });

  it('[US-12 CA-11] el cero es un valor válido, no un dato ausente', () => {
    expect(formatNumero(0)).toBe('0');
  });

  it('[US-12 CA-11] devuelve "—" para valores no numéricos', () => {
    expect(formatNumero(NaN)).toBe('—');
    expect(formatNumero('abc')).toBe('—');
    expect(formatNumero(Infinity)).toBe('—');
  });
});
