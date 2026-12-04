import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { restaurarAncho, simularAncho } from '../../test/simularAncho.js';
import { seleccionar } from '../../test/seleccionar.js';
import DataTable from './DataTable.jsx';

const COLUMNAS = [
  { key: 'codigo', header: 'Código' },
  { key: 'fechaRegistro', header: 'Fecha', sortable: true, ordenInicial: 'desc' },
  {
    key: 'estadoCodigo',
    header: 'Estado',
    sortable: true,
    sortKey: 'estado.orden',
    etiquetasOrden: { asc: 'Estado: del ciclo al final', desc: 'Estado: del final al ciclo' },
  },
];
const DATOS = [{ id: 1, codigo: 'SOL-1', fechaRegistro: '2026-11-01', estadoCodigo: 'ASIGNADA' }];

function Tabla({ alOrdenar }) {
  const [sort, setSort] = useState(null);
  return (
    <DataTable
      caption="Solicitudes"
      columns={COLUMNAS}
      data={DATOS}
      sort={sort}
      onSortChange={(orden) => {
        alOrdenar?.(orden);
        setSort(orden);
      }}
    />
  );
}

afterEach(restaurarAncho);

describe('DataTable · orden por columna', () => {
  it('las cabeceras ordenables son botones con aria-sort y las demás no', async () => {
    simularAncho(true);
    render(<Tabla />);
    expect(screen.getByRole('columnheader', { name: 'Código' })).not.toHaveAttribute('aria-sort');
    expect(screen.getByRole('columnheader', { name: 'Fecha' })).toHaveAttribute(
      'aria-sort',
      'none',
    );
    expect(screen.queryByRole('button', { name: 'Código' })).not.toBeInTheDocument();
  });

  it('cicla inicial → inversa → sin orden y usa `sortKey` como campo', async () => {
    simularAncho(true);
    const pedidos = [];
    render(<Tabla alOrdenar={(o) => pedidos.push(o)} />);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Fecha' }));
    expect(screen.getByRole('columnheader', { name: 'Fecha' })).toHaveAttribute(
      'aria-sort',
      'descending',
    );
    await user.click(screen.getByRole('button', { name: 'Fecha' }));
    expect(screen.getByRole('columnheader', { name: 'Fecha' })).toHaveAttribute(
      'aria-sort',
      'ascending',
    );
    await user.click(screen.getByRole('button', { name: 'Fecha' }));
    await user.click(screen.getByRole('button', { name: 'Estado' }));

    expect(pedidos).toEqual([
      { campo: 'fechaRegistro', direccion: 'desc' },
      { campo: 'fechaRegistro', direccion: 'asc' },
      null,
      { campo: 'estado.orden', direccion: 'asc' },
    ]);
  });

  it('en tarjetas ofrece el selector "Ordenar por"', async () => {
    simularAncho(false);
    const pedidos = [];
    render(<Tabla alOrdenar={(o) => pedidos.push(o)} />);
    const user = userEvent.setup();

    await seleccionar(
      user,
      screen.getByRole('combobox', { name: /Ordenar por/ }),
      'Estado: del final al ciclo',
    );

    expect(pedidos).toEqual([{ campo: 'estado.orden', direccion: 'desc' }]);
  });
});
