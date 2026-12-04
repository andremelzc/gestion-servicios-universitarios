import { describe, expect, it } from 'vitest';
import { urlBandeja } from './urlBandeja.js';

describe('urlBandeja', () => {
  it('lleva el estado y el mismo periodo (atajo) a la bandeja', () => {
    const url = urlBandeja('EN_ATENCION', {
      periodo: { atajo: 'semana', desde: '2026-11-01', hasta: '2026-11-07' },
    });
    expect(url).toBe('/bandeja?pestana=todas&estado=EN_ATENCION&periodo=semana');
  });

  it('un periodo personalizado viaja con sus fechas y los demás filtros equivalentes', () => {
    const url = new URL(
      urlBandeja('RESUELTA', {
        periodo: { atajo: 'personalizado', desde: '2026-10-01', hasta: '2026-10-31' },
        idCategoria: '2',
        idPrioridad: '3',
        idTecnico: '14',
        soloVencidas: true,
        idArea: '1',
      }),
      'http://x',
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({
      pestana: 'todas',
      estado: 'RESUELTA',
      periodo: 'personalizado',
      desde: '2026-10-01',
      hasta: '2026-10-31',
      idCategoria: '2',
      idPrioridad: '3',
      idTecnico: '14',
      urgencia: 'vencidas',
    });
  });
});
