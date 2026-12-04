import { describe, expect, it } from 'vitest';
import {
  describirPeriodo,
  escribirPeriodo,
  esFechaIso,
  hoyLima,
  leerPeriodo,
  parametrosDePeriodo,
  rangoDeAtajo,
  sumarDias,
} from './rangoFechas.js';

describe('hoyLima', () => {
  it('usa el día de Lima y no el de UTC (21:00 en Lima ya es el día siguiente en UTC)', () => {
    expect(hoyLima(new Date('2026-11-08T02:00:00Z'))).toBe('2026-11-07');
  });

  it('a las 05:00 UTC empieza el día en Lima', () => {
    expect(hoyLima(new Date('2026-11-07T04:59:59Z'))).toBe('2026-11-06');
    expect(hoyLima(new Date('2026-11-07T05:00:00Z'))).toBe('2026-11-07');
  });
});

describe('sumarDias y rangoDeAtajo', () => {
  it('cruza de mes y de año', () => {
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28');
    expect(sumarDias('2027-01-01', -1)).toBe('2026-12-31');
  });

  it('aplica la tabla del ADR-015 con hoy incluido', () => {
    expect(rangoDeAtajo('dia', '2026-11-07')).toEqual({
      atajo: 'dia',
      desde: '2026-11-07',
      hasta: '2026-11-07',
    });
    expect(rangoDeAtajo('semana', '2026-11-07')).toMatchObject({
      desde: '2026-11-01',
      hasta: '2026-11-07',
    });
    expect(rangoDeAtajo('mes', '2026-11-07')).toMatchObject({
      desde: '2026-10-09',
      hasta: '2026-11-07',
    });
  });

  it('un atajo desconocido no define periodo', () => {
    expect(rangoDeAtajo('x', '2026-11-07')).toEqual({ atajo: '', desde: '', hasta: '' });
  });
});

describe('esFechaIso', () => {
  it('rechaza formatos y días imposibles', () => {
    expect(esFechaIso('2026-11-07')).toBe(true);
    expect(esFechaIso('2026-02-30')).toBe(false);
    expect(esFechaIso('07/11/2026')).toBe(false);
    expect(esFechaIso(null)).toBe(false);
  });
});

describe('describirPeriodo', () => {
  it('redacta el rango según el mes y el año', () => {
    expect(describirPeriodo({ desde: '2026-11-01', hasta: '2026-11-07' })).toBe(
      '1 al 7 de noviembre',
    );
    expect(describirPeriodo({ desde: '2026-10-28', hasta: '2026-11-03' })).toBe(
      '28 de octubre al 3 de noviembre',
    );
    expect(describirPeriodo({ desde: '2026-11-07', hasta: '2026-11-07' })).toBe('7 de noviembre');
    expect(describirPeriodo({ desde: '2025-12-30', hasta: '2026-01-02' })).toBe(
      '30 de diciembre de 2025 al 2 de enero de 2026',
    );
  });

  it('describe rangos abiertos y la ausencia de periodo', () => {
    expect(describirPeriodo({ desde: '2026-11-01', hasta: '' })).toBe(
      'desde el 1 de noviembre de 2026',
    );
    expect(describirPeriodo({ desde: '', hasta: '2026-11-07' })).toBe(
      'hasta el 7 de noviembre de 2026',
    );
    expect(describirPeriodo({ desde: '', hasta: '' })).toBe('todas las fechas');
  });
});

describe('periodo en la URL', () => {
  it('un atajo solo guarda `periodo` y se recalcula al leerlo', () => {
    const params = escribirPeriodo(
      new URLSearchParams('page=2'),
      rangoDeAtajo('semana', '2026-11-07'),
    );
    expect(params.toString()).toBe('page=2&periodo=semana');
    expect(leerPeriodo(params, { hoy: '2026-11-10' })).toEqual({
      atajo: 'semana',
      desde: '2026-11-04',
      hasta: '2026-11-10',
    });
  });

  it('el rango personalizado guarda las fechas', () => {
    const params = escribirPeriodo(new URLSearchParams(), {
      atajo: 'personalizado',
      desde: '2026-11-01',
      hasta: '2026-11-03',
    });
    expect(params.toString()).toBe('periodo=personalizado&desde=2026-11-01&hasta=2026-11-03');
    expect(leerPeriodo(params)).toEqual({
      atajo: 'personalizado',
      desde: '2026-11-01',
      hasta: '2026-11-03',
    });
  });

  it('sin periodo (o con fechas inválidas) devuelve el valor por defecto', () => {
    expect(leerPeriodo(new URLSearchParams())).toEqual({ atajo: '', desde: '', hasta: '' });
    expect(leerPeriodo(new URLSearchParams('desde=2026-11-09&hasta=2026-11-01'))).toEqual({
      atajo: '',
      desde: '',
      hasta: '',
    });
    const mes = rangoDeAtajo('mes', '2026-11-07');
    expect(leerPeriodo(new URLSearchParams(), { porDefecto: mes })).toEqual(mes);
  });

  it('escribir un periodo vacío limpia los parámetros', () => {
    const params = escribirPeriodo(new URLSearchParams('periodo=mes&desde=2026-11-01'), {
      atajo: '',
      desde: '',
      hasta: '',
    });
    expect(params.toString()).toBe('');
  });
});

describe('parametrosDePeriodo', () => {
  it('omite los extremos vacíos', () => {
    expect(parametrosDePeriodo({ desde: '2026-11-01', hasta: '' })).toEqual({
      desde: '2026-11-01',
    });
  });
});
