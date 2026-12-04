import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import KpiCard from './KpiCard.jsx';

describe('KpiCard', () => {
  it('[US-12 CA-1] muestra el título y el valor exacto', () => {
    render(<KpiCard titulo="Registradas" valor={150} />);

    const grupo = screen.getByRole('group', { name: 'Registradas' });
    expect(grupo).toHaveTextContent('150');
  });

  it('[US-12 CA-1] formatea es-PE con un decimal y muestra la unidad', () => {
    render(<KpiCard titulo="% Resueltas" valor={70.5} unidad="%" />);

    const grupo = screen.getByRole('group', { name: '% Resueltas' });
    expect(grupo).toHaveTextContent('70.5');
    expect(grupo).toHaveTextContent('%');
  });

  it('[US-12 CA-11] muestra "—" cuando el valor es null', () => {
    render(<KpiCard titulo="MTTR" valor={null} unidad="h" />);

    const grupo = screen.getByRole('group', { name: 'MTTR' });
    expect(grupo).toHaveTextContent('—');
    expect(grupo).not.toHaveTextContent('null');
    expect(grupo).not.toHaveTextContent('NaN');
  });

  it('[AUD-14] sin valor muestra "—" y lo explica con texto visible, igual en todas las tarjetas', () => {
    render(<KpiCard titulo="MTTR" valor={undefined} unidad="h" />);

    expect(screen.getByText('Sin datos en el periodo.')).toBeVisible();
    expect(screen.getByText('—')).toHaveAttribute('aria-hidden', 'true');
  });

  it('[AUD-14] una descripción propia sustituye al texto genérico de "sin datos"', () => {
    render(<KpiCard titulo="MTTR" valor={null} descripcion="Aún no hay resueltas." />);

    expect(screen.getByText('Aún no hay resueltas.')).toBeVisible();
    expect(screen.queryByText('Sin datos en el periodo.')).toBeNull();
  });

  it('[US-12 CA-11] no muestra la unidad cuando no hay valor', () => {
    render(<KpiCard titulo="MTTR" valor={null} unidad="h" />);

    expect(screen.getByRole('group', { name: 'MTTR' })).not.toHaveTextContent(/\bh\b/);
  });

  it('[US-12 CA-11] el cero se muestra como 0, no como "—"', () => {
    render(<KpiCard titulo="Pendientes" valor={0} />);

    const grupo = screen.getByRole('group', { name: 'Pendientes' });
    expect(grupo).toHaveTextContent('0');
    expect(grupo).not.toHaveTextContent('—');
  });

  it('[US-12 CA-13] muestra la descripción y oculta el icono decorativo a lectores de pantalla', () => {
    render(
      <KpiCard
        titulo="Vencidas"
        valor={7}
        descripcion="Pendientes fuera de SLA"
        icono={<svg data-testid="icono" />}
      />,
    );

    expect(screen.getByText('Pendientes fuera de SLA')).toBeInTheDocument();
    expect(screen.getByTestId('icono').closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('[US-12 CA-13] no depende del color: título y valor son texto', () => {
    render(<KpiCard titulo="Atendidas" valor={98} />);

    expect(screen.getByText('Atendidas')).toBeVisible();
    expect(screen.getByText('98')).toBeVisible();
  });

  it('[US-12 CA-11] un valor no numérico (NaN, texto, Infinity) se trata como sin datos', () => {
    for (const valor of [NaN, 'abc', Infinity]) {
      const { unmount } = render(<KpiCard titulo="MTTR" valor={valor} unidad="h" />);
      const grupo = screen.getByRole('group', { name: 'MTTR' });
      expect(grupo).toHaveTextContent('—');
      expect(grupo).toHaveTextContent('Sin datos');
      expect(grupo).not.toHaveTextContent('NaN');
      unmount();
    }
  });

  it('[US-12 CA-11] la utilidad .sr-only vive en los estilos globales (base.css)', () => {
    const lee = (ruta) => readFileSync(resolve(process.cwd(), ruta), 'utf8');
    expect(lee('src/styles/base.css')).toMatch(/\.sr-only\s*{/);
    expect(lee('src/features/dashboard/components/KpiCard.css')).not.toMatch(/\.sr-only/);
  });

  describe('comparación con el periodo anterior (#432)', () => {
    it('muestra la variación con signo, flecha y el valor anterior, y la lee completa', () => {
      render(
        <KpiCard titulo="Registradas" valor={150} comparando variacion={12.5} anterior={120} />,
      );

      const grupo = screen.getByRole('group', { name: 'Registradas' });
      expect(within(grupo).getByText('+12.5 %')).toBeVisible();
      expect(within(grupo).getByText('Aumentó 12.5 %')).toHaveClass('sr-only');
      expect(within(grupo).getByText('Periodo anterior: 120')).toBeVisible();
    });

    it('la mejora depende de si bajar es bueno (pendientes, vencidas, tiempo de resolución)', () => {
      const { container, rerender } = render(
        <KpiCard
          titulo="Vencidas"
          valor={3}
          comparando
          variacion={-40}
          anterior={5}
          mejoraAlBajar
        />,
      );
      expect(container.querySelector('.kpi-card__comparacion--buena')).not.toBeNull();
      expect(screen.getByText('-40 %')).toBeVisible();

      rerender(
        <KpiCard
          titulo="Vencidas"
          valor={8}
          comparando
          variacion={60}
          anterior={5}
          mejoraAlBajar
        />,
      );
      expect(container.querySelector('.kpi-card__comparacion--mala')).not.toBeNull();
    });

    it('sin variación calculable o sin dato anterior lo dice en texto', () => {
      render(<KpiCard titulo="MTTR" valor={5} comparando variacion={null} anterior={null} />);

      expect(screen.getByText('Sin dato del periodo anterior')).toBeVisible();
      expect(screen.queryByText(/%/)).toBeNull();
    });

    it('sin comparar no muestra nada de comparación', () => {
      render(<KpiCard titulo="Registradas" valor={150} variacion={12.5} anterior={120} />);

      expect(screen.queryByText(/Periodo anterior/)).toBeNull();
    });
  });
});
