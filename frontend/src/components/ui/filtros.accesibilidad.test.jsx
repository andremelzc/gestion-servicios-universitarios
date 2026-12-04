// Accesibilidad de los filtros nuevos (#435). El proyecto no tiene jest-axe: se comprueba por rol,
// etiqueta y atributos ARIA lo que un lector de pantalla y el teclado necesitan, y por lectura del
// CSS lo que jsdom no calcula (objetivos táctiles de 44 px, foco visible, sin ancho fijo).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import FiltrosBandeja from '../../features/gestion/components/FiltrosBandeja.jsx';
import FiltrosDashboard from '../../features/dashboard/components/FiltrosDashboard.jsx';
import MisSolicitudesPage from '../../features/solicitudes/pages/MisSolicitudesPage.jsx';
import PanelFiltros from './PanelFiltros.jsx';
import { rangoDeAtajo } from './rangoFechas.js';

const CATALOGOS = {
  categorias: [{ id: 2, nombre: 'Redes' }],
  prioridades: [{ id: 3, nombre: 'Alta' }],
  tecnicos: [{ id: 14, nombre: 'Carlos', apellido: 'Ruiz' }],
};
const SELECTOR_CONTROLES = 'input, button, select, textarea, [role="combobox"]';

// Todo control del contenedor debe tener nombre accesible (etiqueta, aria-label o texto).
function sinNombre(contenedor) {
  return [...contenedor.querySelectorAll(SELECTOR_CONTROLES)]
    .filter((el) => el.type !== 'hidden')
    .filter((el) => {
      try {
        expect(el).toHaveAccessibleName();
        return false;
      } catch {
        return true;
      }
    })
    .map((el) => el.outerHTML.slice(0, 80));
}

const css = (ruta) => readFileSync(resolve(process.cwd(), ruta), 'utf8');

describe('filtros · etiquetas y nombres accesibles', () => {
  it('Mis solicitudes: todos los controles de filtro tienen nombre', async () => {
    const { container } = render(
      <MemoryRouter
        initialEntries={[
          '/mis-solicitudes?periodo=personalizado&desde=2026-10-01&hasta=2026-10-31&estado=CERRADA',
        ]}
      >
        <MisSolicitudesPage />
      </MemoryRouter>,
    );
    await screen.findByRole('table', { name: 'Mis solicitudes' });
    await screen.findByLabelText('Categoría');

    expect(sinNombre(container)).toEqual([]);
    expect(screen.getByRole('group', { name: 'Periodo' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Buscar' })).toBeInTheDocument();
  });

  it('bandejas: todos los controles tienen nombre y las fechas están etiquetadas', () => {
    const filtros = {
      periodo: { atajo: 'personalizado', desde: '2026-11-01', hasta: '2026-11-07' },
      estado: '',
      idPrioridad: '3',
      idCategoria: '',
      idTecnico: '',
      urgencia: 'vencidas',
      q: 'wifi',
      cambiar: vi.fn(),
      cambiarPeriodo: vi.fn(),
      fechas: {
        resuelta: { atajo: 'semana', desde: '2026-11-01', hasta: '2026-11-07' },
        cerrada: { atajo: '', desde: '', hasta: '' },
        limite: { atajo: '', desde: '', hasta: '' },
      },
      cambiarFecha: vi.fn(),
      setBusqueda: vi.fn(),
      limpiar: vi.fn(),
    };
    const { container } = render(
      <FiltrosBandeja filtros={filtros} catalogos={CATALOGOS} conTecnico conEstado />,
    );

    expect(sinNombre(container)).toEqual([]);
    expect(screen.getByRole('group', { name: 'Fecha de registro' })).toBeInTheDocument();
    expect(screen.getByLabelText('Desde')).toHaveAttribute('type', 'date');
    expect(screen.getByLabelText('Hasta')).toHaveAttribute('type', 'date');
    expect(screen.getByLabelText('Urgencia')).toBeInTheDocument();
    // "Más fechas" se abre solo porque hay una fecha activa, y cada rango es un grupo con nombre.
    expect(screen.getByRole('button', { name: 'Más fechas' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    for (const nombre of ['Fecha de resolución', 'Fecha de cierre', 'Fecha límite de SLA']) {
      expect(screen.getByRole('group', { name: nombre })).toBeInTheDocument();
    }
  });

  it('dashboard: todos los controles tienen nombre', () => {
    const filtros = {
      periodo: rangoDeAtajo('mes', '2026-11-07'),
      esPeriodoPorDefecto: true,
      idArea: '2',
      idCategoria: '2',
      idPrioridad: '',
      estado: 'RESUELTA',
      idTecnico: '',
      soloVencidas: true,
      comparar: true,
      cambiar: vi.fn(),
      cambiarPeriodo: vi.fn(),
      limpiar: vi.fn(),
    };
    const { container } = render(
      <FiltrosDashboard
        filtros={filtros}
        catalogos={CATALOGOS}
        areas={[{ id: 2, nombre: 'Infraestructura' }]}
      />,
    );

    expect(sinNombre(container)).toEqual([]);
  });
});

describe('filtros · teclado y lector de pantalla', () => {
  it('el botón "Filtros" anuncia si el panel está abierto y controla su contenido', async () => {
    render(
      <PanelFiltros activos={2}>
        <button type="button">Dentro</button>
      </PanelFiltros>,
    );
    const user = userEvent.setup();
    const boton = screen.getByRole('button', { name: 'Filtros (2 activos)' });

    expect(boton).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById(boton.getAttribute('aria-controls'))).toContainElement(
      screen.getByRole('button', { name: 'Dentro', hidden: true }),
    );
    await user.click(boton);
    expect(boton).toHaveAttribute('aria-expanded', 'true');
  });

  it('los atajos de periodo se recorren con Tab y las flechas, y el rango se anuncia', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/mis-solicitudes']}>
        <MisSolicitudesPage />
      </MemoryRouter>,
    );
    await screen.findByRole('table', { name: 'Mis solicitudes' });

    await user.click(screen.getByRole('radio', { name: 'Todas las fechas' }));
    await user.keyboard('{ArrowDown}');

    expect(screen.getByRole('radio', { name: 'Último día' })).toHaveFocus();
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Último día' })).toBeChecked());
    const estados = screen.getAllByRole('status').map((el) => el.textContent);
    expect(estados.some((texto) => texto.startsWith('Mostrando: '))).toBe(true);
  });
});

describe('filtros · CSS responsive y táctil', () => {
  const ARCHIVOS = [
    'src/components/ui/RangoFechas.css',
    'src/components/ui/PanelFiltros.css',
    'src/components/ui/FiltrosActivos.css',
  ];

  it('los controles interactivos miden al menos 44 px (--touch-target)', () => {
    expect(css('src/components/ui/RangoFechas.css')).toMatch(
      /\.rango-fechas__opcion span[^}]*min-height:\s*var\(--touch-target,\s*44px\)/s,
    );
    expect(css('src/components/ui/RangoFechas.css')).toMatch(
      /\.rango-fechas__campo input\s*{[^}]*min-height:\s*var\(--touch-target,\s*44px\)/s,
    );
    expect(css('src/components/ui/PanelFiltros.css')).toMatch(
      /\.panel-filtros__boton\s*{[^}]*min-height:\s*var\(--touch-target,\s*44px\)/s,
    );
    const chips = css('src/components/ui/FiltrosActivos.css');
    expect(chips.match(/min-height:\s*var\(--touch-target,\s*44px\)/g)).toHaveLength(1);
    expect(chips).toMatch(
      /\.filtros-activos__chip,\s*\.filtros-activos__limpiar\s*{[^}]*min-height/s,
    );
  });

  it('el foco es visible en cada control (el radio oculto lo muestra en su etiqueta)', () => {
    expect(css('src/components/ui/RangoFechas.css')).toMatch(
      /input:focus-visible \+ span\s*{[^}]*outline:\s*3px solid/s,
    );
    expect(css('src/components/ui/RangoFechas.css')).toMatch(
      /input:focus-visible\s*{[^}]*outline/s,
    );
    expect(css('src/components/ui/PanelFiltros.css')).toMatch(/:focus-visible\s*{[^}]*outline/s);
    expect(css('src/components/ui/FiltrosActivos.css')).toMatch(
      /:focus-visible[^{]*{[^}]*outline/s,
    );
  });

  it('ningún ancho es fijo en píxeles (sin scroll horizontal a 375 px) y las rejillas usan minmax(0, 1fr)', () => {
    for (const archivo of ARCHIVOS) {
      const texto = css(archivo);
      expect(texto).not.toMatch(/(?<![-\w])width:\s*\d{3,}px/);
      for (const [, valor] of texto.matchAll(/grid-template-columns:\s*([^;]+);/g)) {
        expect(valor).toMatch(/minmax\(0,\s*1fr\)|minmax\(12rem,\s*1fr\)/);
      }
    }
  });

  it('bajo 768 px el panel se pliega y desde 768 px queda siempre abierto', () => {
    const texto = css('src/components/ui/PanelFiltros.css');
    expect(texto).toMatch(
      /@media \(max-width:\s*767px\)\s*{[^@]*\.panel-filtros__boton\s*{\s*display:\s*flex/s,
    );
    expect(texto).toMatch(/\.panel-filtros__cuerpo--plegado\s*{\s*display:\s*none/);
    expect(texto).toMatch(/\.panel-filtros__boton\s*{[^}]*display:\s*none/s);
  });

  it('las dos fechas se apilan bajo 400 px para que quepan a 375 px', () => {
    expect(css('src/components/ui/RangoFechas.css')).toMatch(
      /@media \(max-width:\s*399px\)\s*{\s*\.rango-fechas__fechas\s*{\s*grid-template-columns:\s*minmax\(0,\s*1fr\)/,
    );
  });
});
