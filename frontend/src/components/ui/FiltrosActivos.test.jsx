import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import FiltrosActivos from './FiltrosActivos.jsx';
import { aplicarParametros, leerOrden, textoOrden, useParametrosUrl } from './filtrosUrl.js';

describe('FiltrosActivos', () => {
  it('no dibuja nada sin filtros', () => {
    const { container } = render(<FiltrosActivos filtros={[]} onLimpiar={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('quita un chip o todos, con nombres accesibles', async () => {
    const quitar = vi.fn();
    const limpiar = vi.fn();
    render(
      <FiltrosActivos
        filtros={[
          { id: 'cat', etiqueta: 'Categoría: Redes', onQuitar: quitar },
          { id: 'urg', etiqueta: 'Urgencia: Vencidas', onQuitar: () => {} },
        ]}
        onLimpiar={limpiar}
      />,
    );
    const user = userEvent.setup();
    expect(screen.getByRole('region', { name: 'Filtros activos' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Quitar filtro Categoría: Redes' }));
    expect(quitar).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Limpiar todos los filtros' }));
    expect(limpiar).toHaveBeenCalledTimes(1);
  });
});

describe('filtrosUrl', () => {
  it('borra los valores vacíos y escribe los booleanos como 1', () => {
    const params = aplicarParametros(new URLSearchParams('a=1&b=2'), {
      a: '',
      b: 'x',
      c: true,
      d: false,
      e: 7,
    });
    expect(params.toString()).toBe('b=x&c=1&e=7');
  });

  it('lee y escribe el orden solo para campos permitidos', () => {
    const campos = ['fechaRegistro', 'estado.orden'];
    expect(leerOrden(new URLSearchParams('sort=fechaRegistro,desc'), campos)).toEqual({
      campo: 'fechaRegistro',
      direccion: 'desc',
    });
    expect(leerOrden(new URLSearchParams('sort=password,asc'), campos)).toBeNull();
    expect(leerOrden(new URLSearchParams('sort=fechaRegistro,raro'), campos)).toBeNull();
    expect(textoOrden({ campo: 'estado.orden', direccion: 'asc' })).toBe('estado.orden,asc');
    expect(textoOrden(null)).toBe('');
  });

  it('useParametrosUrl escribe en la URL', async () => {
    function Sonda() {
      const [params, cambiar] = useParametrosUrl();
      const { search } = useLocation();
      return (
        <>
          <button type="button" onClick={() => cambiar({ q: 'wifi' })}>
            Buscar
          </button>
          <output>{`${params.get('q') ?? ''}|${search}`}</output>
        </>
      );
    }
    render(
      <MemoryRouter initialEntries={['/x?estado=ASIGNADA']}>
        <Sonda />
      </MemoryRouter>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(screen.getByRole('status')).toHaveTextContent('wifi|?estado=ASIGNADA&q=wifi');
  });
});
