import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { rangoDeAtajo } from '../../../components/ui/rangoFechas.js';
import { seleccionar } from '../../../test/seleccionar.js';
import FiltrosDashboard from './FiltrosDashboard.jsx';

const CATALOGOS = {
  categorias: [{ id: 2, nombre: 'Redes y Wi-Fi' }],
  prioridades: [{ id: 3, nombre: 'Alta' }],
  tecnicos: [{ id: 14, nombre: 'Carlos', apellido: 'Ruiz' }],
};
const AREAS = [
  { id: 1, nombre: 'Tecnología' },
  { id: 2, nombre: 'Infraestructura' },
];

// Filtros como los entrega `useFiltrosDashboard`, con espías en los cambios.
function crearFiltros(extra = {}) {
  return {
    periodo: rangoDeAtajo('mes', '2026-11-07'),
    esPeriodoPorDefecto: true,
    idArea: '',
    idCategoria: '',
    idPrioridad: '',
    estado: '',
    idTecnico: '',
    soloVencidas: false,
    comparar: false,
    cambiar: vi.fn(),
    cambiarPeriodo: vi.fn(),
    limpiar: vi.fn(),
    ...extra,
  };
}

function renderizar(filtros = crearFiltros(), props = {}) {
  render(
    <MemoryRouter>
      <FiltrosDashboard filtros={filtros} catalogos={CATALOGOS} {...props} />
    </MemoryRouter>,
  );
  return filtros;
}

describe('FiltrosDashboard', () => {
  it('[#432] es una región de búsqueda con el periodo "Último mes" elegido por defecto', () => {
    renderizar();

    expect(screen.getByRole('search', { name: 'Filtros del dashboard' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Último mes' })).toBeChecked();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Mostrando: 9 de octubre al 7 de noviembre',
    );
  });

  it('[#432] no tiene botón "Aplicar" ni texto largo de ayuda', () => {
    renderizar();

    expect(screen.queryByRole('button', { name: 'Aplicar' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Sin fechas se muestran/)).not.toBeInTheDocument();
  });

  it('[#432] cada cambio se entrega al instante', async () => {
    const filtros = renderizar();
    const user = userEvent.setup();

    await user.click(screen.getByRole('radio', { name: 'Última semana' }));
    expect(filtros.cambiarPeriodo).toHaveBeenCalledWith(
      expect.objectContaining({ atajo: 'semana' }),
    );

    await seleccionar(user, screen.getByLabelText('Categoría'), 'Redes y Wi-Fi');
    expect(filtros.cambiar).toHaveBeenLastCalledWith({ idCategoria: '2' });
    await seleccionar(user, screen.getByLabelText('Prioridad'), 'Alta');
    expect(filtros.cambiar).toHaveBeenLastCalledWith({ idPrioridad: '3' });
    await seleccionar(user, screen.getByLabelText('Estado'), 'En atención');
    expect(filtros.cambiar).toHaveBeenLastCalledWith({ estado: 'EN_ATENCION' });
    await seleccionar(user, screen.getByLabelText('Responsable'), 'Carlos Ruiz');
    expect(filtros.cambiar).toHaveBeenLastCalledWith({ idTecnico: '14' });

    await user.click(screen.getByLabelText('Solo vencidas'));
    expect(filtros.cambiar).toHaveBeenLastCalledWith({ soloVencidas: true });
    await user.click(screen.getByLabelText('Comparar con el periodo anterior'));
    expect(filtros.cambiar).toHaveBeenLastCalledWith({ comparar: true });
  });

  it('[#432] sin filtros activos no hay chips ni "Limpiar"', () => {
    renderizar();

    expect(screen.queryByRole('region', { name: 'Filtros activos' })).not.toBeInTheDocument();
  });

  it('[#432] los filtros activos son chips que se quitan uno a uno, y "Limpiar" quita todos', async () => {
    const filtros = renderizar(
      crearFiltros({
        idCategoria: '2',
        estado: 'RESUELTA',
        soloVencidas: true,
        esPeriodoPorDefecto: false,
        periodo: { atajo: 'semana', desde: '2026-11-01', hasta: '2026-11-07' },
      }),
    );
    const user = userEvent.setup();

    expect(
      screen.getByRole('button', { name: 'Quitar filtro Periodo: 1 al 7 de noviembre' }),
    ).toBeVisible();
    await user.click(
      screen.getByRole('button', { name: 'Quitar filtro Categoría: Redes y Wi-Fi' }),
    );
    expect(filtros.cambiar).toHaveBeenLastCalledWith({ idCategoria: '' });
    await user.click(screen.getByRole('button', { name: 'Quitar filtro Estado: Resuelta' }));
    expect(filtros.cambiar).toHaveBeenLastCalledWith({ estado: '' });
    await user.click(screen.getByRole('button', { name: 'Quitar filtro Solo vencidas' }));
    expect(filtros.cambiar).toHaveBeenLastCalledWith({ soloVencidas: '' });

    await user.click(screen.getByRole('button', { name: 'Limpiar todos los filtros' }));
    expect(filtros.limpiar).toHaveBeenCalledTimes(1);
  });

  it('[DASH-15 CA-4] sin `areas` no hay selector de Área; con `areas`, sí', async () => {
    const { unmount } = render(
      <MemoryRouter>
        <FiltrosDashboard filtros={crearFiltros()} catalogos={CATALOGOS} />
      </MemoryRouter>,
    );
    expect(screen.queryByLabelText('Área')).not.toBeInTheDocument();
    unmount();

    const filtros = renderizar(crearFiltros(), { areas: AREAS });
    await seleccionar(userEvent.setup(), screen.getByLabelText('Área'), 'Infraestructura');
    expect(filtros.cambiar).toHaveBeenLastCalledWith({ idArea: '2' });
  });

  it('[DASH-15 CA-4] el chip del área usa su nombre', () => {
    renderizar(crearFiltros({ idArea: '2' }), { areas: AREAS });

    expect(
      screen.getByRole('button', { name: 'Quitar filtro Área: Infraestructura' }),
    ).toBeVisible();
  });

  it('[DASH-15 CA-4] errorAreas se anuncia como alerta', () => {
    renderizar(crearFiltros(), { errorAreas: 'No se pudieron cargar las áreas.' });

    expect(screen.getByRole('alert')).toHaveTextContent('No se pudieron cargar las áreas.');
  });
});
