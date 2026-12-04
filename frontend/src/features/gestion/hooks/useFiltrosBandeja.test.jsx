import { act, renderHook } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { hoyLima, rangoDeAtajo } from '../../../components/ui/rangoFechas.js';
import useFiltrosBandeja from './useFiltrosBandeja.js';

function montar(url = '/bandeja') {
  const wrapper = ({ children }) => <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>;
  return renderHook(
    () => {
      const filtros = useFiltrosBandeja();
      return { filtros, ubicacion: useLocation() };
    },
    { wrapper },
  );
}

describe('useFiltrosBandeja · fechas de resolución, cierre y SLA', () => {
  it('sin parámetros no acota ninguna de las tres fechas', () => {
    const { result } = montar();
    expect(result.current.filtros.fechas.resuelta.atajo).toBe('');
    const claves = Object.keys(result.current.filtros.consulta);
    expect(claves.some((c) => /^(resuelta|cerrada|limite)/.test(c))).toBe(false);
  });

  it('lee de la URL los rangos personalizados y los envía con los nombres del API', () => {
    const { result } = montar(
      '/bandeja?resPeriodo=personalizado&resDesde=2026-11-01&resHasta=2026-11-07' +
        '&cerPeriodo=personalizado&cerDesde=2026-11-02' +
        '&limPeriodo=personalizado&limHasta=2026-11-30',
    );
    expect(result.current.filtros.consulta).toMatchObject({
      resueltaDesde: '2026-11-01',
      resueltaHasta: '2026-11-07',
      cerradaDesde: '2026-11-02',
      limiteHasta: '2026-11-30',
    });
    expect(result.current.filtros.consulta).not.toHaveProperty('cerradaHasta');
    expect(result.current.filtros.consulta).not.toHaveProperty('limiteDesde');
    // No se mezclan con la fecha de registro.
    expect(result.current.filtros.consulta).not.toHaveProperty('desde');
  });

  it('un atajo se recalcula con el día de hoy en Lima', () => {
    const { result } = montar('/bandeja?resPeriodo=semana');
    const esperado = rangoDeAtajo('semana', hoyLima());
    expect(result.current.filtros.consulta.resueltaDesde).toBe(esperado.desde);
    expect(result.current.filtros.consulta.resueltaHasta).toBe(esperado.hasta);
  });

  it('ignora valores inválidos: fecha mal escrita, atajo desconocido y desde > hasta', () => {
    const { result } = montar(
      '/bandeja?resPeriodo=siempre&cerDesde=2026-13-40&limDesde=2026-11-20&limHasta=2026-11-01',
    );
    const { fechas } = result.current.filtros;
    expect(fechas.resuelta.atajo).toBe('');
    expect(fechas.cerrada.atajo).toBe('');
    expect(fechas.limite.atajo).toBe('');
  });

  it('cambiarFecha escribe los parámetros con prefijo y reinicia la página', () => {
    const { result } = montar('/bandeja?periodo=mes');
    act(() => result.current.filtros.setPagina(3));
    act(() =>
      result.current.filtros.cambiarFecha('cerrada', {
        atajo: 'personalizado',
        desde: '2026-11-01',
        hasta: '2026-11-07',
      }),
    );
    expect(result.current.ubicacion.search).toContain('cerPeriodo=personalizado');
    expect(result.current.ubicacion.search).toContain('cerDesde=2026-11-01');
    expect(result.current.ubicacion.search).toContain('cerHasta=2026-11-07');
    expect(result.current.ubicacion.search).toContain('periodo=mes');
    expect(result.current.filtros.pagina).toBe(0);

    act(() => result.current.filtros.cambiarFecha('cerrada', rangoDeAtajo('dia')));
    expect(result.current.ubicacion.search).toContain('cerPeriodo=dia');
    expect(result.current.ubicacion.search).not.toContain('cerDesde');
  });

  it('limpiar quita las tres fechas y la fecha de registro', () => {
    const { result } = montar(
      '/bandeja?pestana=todas&periodo=mes&resPeriodo=dia&cerPeriodo=semana&limPeriodo=mes',
    );
    act(() => result.current.filtros.limpiar());
    expect(result.current.ubicacion.search).toBe('?pestana=todas');
  });
});
