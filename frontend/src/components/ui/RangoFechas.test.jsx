import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RangoFechas from './RangoFechas.jsx';

// Hoy en Lima: sábado 7 de noviembre de 2026 (a las 02:00 UTC del domingo ya es 21:00 en Lima).
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-08T02:00:00Z') });
});
afterEach(() => vi.useRealTimers());

function Controlado({ inicial, alCambiar, ...props }) {
  const [valor, setValor] = useState(inicial);
  return (
    <RangoFechas
      valor={valor}
      onChange={(nuevo) => {
        alCambiar?.(nuevo);
        setValor(nuevo);
      }}
      {...props}
    />
  );
}

const SIN = { atajo: '', desde: '', hasta: '' };

describe('RangoFechas', () => {
  it('ofrece los atajos y Personalizado como grupo con nombre', () => {
    render(<Controlado inicial={SIN} />);
    const grupo = screen.getByRole('group', { name: 'Periodo' });
    expect(grupo).toBeInTheDocument();
    for (const nombre of ['Último día', 'Última semana', 'Último mes', 'Personalizado']) {
      expect(screen.getByRole('radio', { name: nombre })).toBeInTheDocument();
    }
    expect(screen.queryByRole('radio', { name: 'Todas las fechas' })).not.toBeInTheDocument();
  });

  it('con `permitirTodas` suma "Todas las fechas"', () => {
    render(<Controlado inicial={SIN} permitirTodas />);
    expect(screen.getByRole('radio', { name: 'Todas las fechas' })).toBeChecked();
  });

  it('calcula el atajo en días de Lima con hoy incluido y anuncia el rango', async () => {
    const alCambiar = vi.fn();
    render(<Controlado inicial={SIN} permitirTodas alCambiar={alCambiar} />);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    await user.click(screen.getByRole('radio', { name: 'Última semana' }));

    expect(alCambiar).toHaveBeenLastCalledWith({
      atajo: 'semana',
      desde: '2026-11-01',
      hasta: '2026-11-07',
    });
    const resumen = screen.getByRole('status');
    expect(resumen).toHaveTextContent('Mostrando: 1 al 7 de noviembre');
    expect(resumen).toHaveAttribute('aria-live', 'polite');
  });

  it('Último día es solo hoy y Último mes retrocede 29 días', async () => {
    const alCambiar = vi.fn();
    render(<Controlado inicial={SIN} alCambiar={alCambiar} />);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    await user.click(screen.getByRole('radio', { name: 'Último día' }));
    expect(screen.getByRole('status')).toHaveTextContent('Mostrando: 7 de noviembre');

    await user.click(screen.getByRole('radio', { name: 'Último mes' }));
    expect(alCambiar).toHaveBeenLastCalledWith({
      atajo: 'mes',
      desde: '2026-10-09',
      hasta: '2026-11-07',
    });
  });

  it('Personalizado muestra las dos fechas y conserva el rango anterior', async () => {
    render(<Controlado inicial={{ atajo: 'semana', desde: '2026-11-01', hasta: '2026-11-07' }} />);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    expect(screen.queryByLabelText('Desde')).not.toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Personalizado' }));

    expect(screen.getByLabelText('Desde')).toHaveValue('2026-11-01');
    expect(screen.getByLabelText('Hasta')).toHaveValue('2026-11-07');
  });

  it('aplica un rango personalizado válido', () => {
    const alCambiar = vi.fn();
    render(
      <Controlado
        inicial={{ atajo: 'personalizado', desde: '2026-11-01', hasta: '2026-11-07' }}
        alCambiar={alCambiar}
      />,
    );
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-11-05' } });
    expect(alCambiar).toHaveBeenLastCalledWith({
      atajo: 'personalizado',
      desde: '2026-11-01',
      hasta: '2026-11-05',
    });
    expect(screen.getByRole('status')).toHaveTextContent('Mostrando: 1 al 5 de noviembre');
  });

  it('con desde posterior a hasta muestra el error en el campo y no aplica el filtro', () => {
    const alCambiar = vi.fn();
    render(
      <Controlado
        inicial={{ atajo: 'personalizado', desde: '2026-11-01', hasta: '2026-11-07' }}
        alCambiar={alCambiar}
      />,
    );
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-11-09' } });

    expect(alCambiar).not.toHaveBeenCalled();
    const error = screen.getByRole('alert');
    expect(error).toHaveTextContent('La fecha inicial no puede ser posterior a la fecha final.');
    expect(screen.getByLabelText('Desde')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Desde')).toHaveAccessibleDescription(error.textContent);
    expect(screen.getByLabelText('Hasta')).toHaveAttribute('aria-invalid', 'true');
    // El rango activo sigue siendo el último válido.
    expect(screen.getByRole('status')).toHaveTextContent('Mostrando: 1 al 7 de noviembre');

    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-11-03' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(alCambiar).toHaveBeenCalledWith({
      atajo: 'personalizado',
      desde: '2026-11-03',
      hasta: '2026-11-07',
    });
  });

  it('se maneja solo con teclado: las flechas mueven la selección entre atajos', async () => {
    const alCambiar = vi.fn();
    render(<Controlado inicial={SIN} alCambiar={alCambiar} permitirTodas />);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    await user.tab();
    expect(screen.getByRole('radio', { name: 'Todas las fechas' })).toHaveFocus();
    await user.keyboard('{ArrowDown}');

    expect(screen.getByRole('radio', { name: 'Último día' })).toBeChecked();
    expect(alCambiar).toHaveBeenLastCalledWith({
      atajo: 'dia',
      desde: '2026-11-07',
      hasta: '2026-11-07',
    });
  });
});
