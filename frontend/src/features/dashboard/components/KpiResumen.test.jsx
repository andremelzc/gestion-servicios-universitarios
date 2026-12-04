import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { kpisEjemplo } from '../../../test/handlers/dashboard.js';
import KpiResumen from './KpiResumen.jsx';

// Cifra mostrada por la tarjeta `nombre`.
function cifra(nombre) {
  const grupo = screen.getByRole('group', { name: nombre });
  return grupo.querySelector('.kpi-card__valor');
}

describe('KpiResumen', () => {
  it('[US-12 CA-1] muestra los KPIs con las cifras del backend', () => {
    render(<KpiResumen datos={kpisEjemplo} />);

    expect(cifra('Registradas')).toHaveTextContent('150');
    expect(cifra('Pendientes')).toHaveTextContent('45');
    expect(cifra('Atendidas')).toHaveTextContent('98');
    expect(cifra('% Resueltas')).toHaveTextContent('70.5%');
    expect(cifra('Tiempo medio de resolución')).toHaveTextContent('24.5h');
    expect(cifra('Vencidas')).toHaveTextContent('7');
    expect(cifra('Resueltas en el periodo')).toHaveTextContent('88');
    expect(cifra('Cumplimiento del SLA')).toHaveTextContent('82.5%');
  });

  it('[US-12 CA-13] es una región con un h2 "Indicadores clave" como nombre accesible', () => {
    render(<KpiResumen datos={kpisEjemplo} />);

    const region = screen.getByRole('region', { name: 'Indicadores clave' });
    expect(
      within(region).getByRole('heading', { level: 2, name: 'Indicadores clave' }),
    ).toBeInTheDocument();
    // La rejilla interna no repite el nombre de la región.
    expect(screen.getAllByRole('region', { name: 'Indicadores clave' })).toHaveLength(1);
    expect(within(region).getByRole('group', { name: 'Registradas' })).toBeInTheDocument();
  });

  it('[US-12 CA-11] con MTTR null muestra "—", lo explica y no afecta a los demás KPIs', () => {
    render(
      <KpiResumen
        datos={{ ...kpisEjemplo, atendidas: 0, porcentajeResueltas: 0, mttrHoras: null }}
      />,
    );

    const mttr = screen.getByRole('group', { name: 'Tiempo medio de resolución' });
    expect(within(mttr).getByText('—')).toBeInTheDocument();
    expect(
      within(mttr).getByText('Aún no hay solicitudes resueltas en el período.'),
    ).toBeInTheDocument();
    expect(mttr).not.toHaveTextContent('NaN');
    expect(mttr).not.toHaveTextContent('null');
    expect(cifra('Registradas')).toHaveTextContent('150');
    expect(cifra('% Resueltas')).toHaveTextContent('0%');
  });

  it('[US-12 CA-11] con MTTR numérico no muestra la nota de "sin resueltas"', () => {
    render(<KpiResumen datos={kpisEjemplo} />);

    expect(screen.queryByText('Aún no hay solicitudes resueltas en el período.')).toBeNull();
  });

  it('[US-12 CA-11] sin datos (null) muestra "—" en todos los KPIs en lugar de romper', () => {
    render(<KpiResumen datos={null} />);

    expect(screen.getAllByText('—')).toHaveLength(8);
    // AUD-14: cada tarjeta vacía explica el marcador con texto visible.
    expect(screen.getAllByText(/^(Sin datos en el periodo\.|Aún no hay)/)).toHaveLength(8);
  });

  it('[#432] sin `comparar` no hay variaciones ni periodo anterior', () => {
    render(<KpiResumen datos={kpisConComparacion} />);

    expect(screen.queryByText(/Periodo anterior/)).toBeNull();
    expect(screen.queryByText(/Comparando con/)).toBeNull();
  });

  it('[#432] con `comparar` cada indicador muestra su variación y el periodo comparado', () => {
    render(<KpiResumen datos={kpisConComparacion} comparar />);

    expect(
      screen.getByText('Comparando con el periodo anterior: 1 al 30 de septiembre'),
    ).toBeVisible();
    const registradas = screen.getByRole('group', { name: 'Registradas' });
    expect(within(registradas).getByText('+25 %')).toBeVisible();
    expect(within(registradas).getByText('Periodo anterior: 120')).toBeVisible();
    // Bajar vencidas es una mejora.
    const vencidas = screen.getByRole('group', { name: 'Vencidas' });
    expect(within(vencidas).getByText('-30 %')).toBeVisible();
    expect(vencidas.querySelector('.kpi-card__comparacion--buena')).not.toBeNull();
    // Sin variación calculable (null) solo se muestra el valor anterior.
    const mttr = screen.getByRole('group', { name: 'Tiempo medio de resolución' });
    expect(within(mttr).getByText('Periodo anterior: 20 h')).toBeVisible();
    expect(within(mttr).queryByText(/%/)).toBeNull();
    // Los dos porcentajes no traen variación en el contrato: solo el valor previo.
    const sla = screen.getByRole('group', { name: 'Cumplimiento del SLA' });
    expect(within(sla).getByText('Periodo anterior: 70 %')).toBeVisible();
  });
});

const kpisConComparacion = {
  ...kpisEjemplo,
  anterior: {
    desde: '2026-09-01',
    hasta: '2026-09-30',
    registradas: 120,
    pendientes: 50,
    atendidas: 80,
    porcentajeResueltas: 60,
    mttrHoras: 20,
    vencidas: 10,
    resueltasEnPeriodo: 70,
    cumplimientoSla: 70,
  },
  variacion: {
    registradas: 25,
    pendientes: -10,
    atendidas: 22.5,
    mttrHoras: null,
    vencidas: -30,
    resueltasEnPeriodo: 25.7,
  },
};
