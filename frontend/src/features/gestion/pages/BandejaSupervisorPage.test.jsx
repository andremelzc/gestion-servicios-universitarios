import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { paginaDe, problema, resumenEjemplo } from '../../../test/handlers/gestion.js';
import { server } from '../../../test/server.js';
import { restaurarAncho, simularAncho } from '../../../test/simularAncho.js';
import BandejaSupervisorPage from './BandejaSupervisorPage.jsx';
import { seleccionar } from '../../../test/seleccionar.js';

// Registra cada consulta que llega a `GET /solicitudes` y responde con la lista indicada.
function espiarBandeja(respuesta = () => paginaDe([resumenEjemplo])) {
  const consultas = [];
  server.use(
    http.get('*/api/v1/solicitudes', ({ request }) => {
      const url = new URL(request.url);
      consultas.push(url.searchParams);
      return HttpResponse.json(respuesta(url.searchParams));
    }),
  );
  return consultas;
}

const ultima = (consultas) => consultas[consultas.length - 1];

beforeEach(() => simularAncho(true));
afterEach(restaurarAncho);

describe('BandejaSupervisorPage', () => {
  it('lista la bandeja con prioridad, estado y SLA, y consulta primero "Por asignar"', async () => {
    const consultas = espiarBandeja();
    render(
      <MemoryRouter>
        <BandejaSupervisorPage />
      </MemoryRouter>,
    );

    const fila = (await screen.findByText('SOL-2026-0150')).closest('tr');
    expect(within(fila).getByText('Proyector sin imagen')).toBeInTheDocument();
    expect(within(fila).getByText('Alta')).toBeInTheDocument();
    expect(within(fila).getByText('En evaluación')).toBeInTheDocument();
    expect(within(fila).getByText('Vencida')).toBeInTheDocument();
    expect(consultas[0].getAll('estado')).toEqual(['REGISTRADA', 'EN_EVALUACION']);
    expect(screen.getByRole('tab', { name: 'Por asignar' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('cambia de pestaña y consulta los estados de esa vista', async () => {
    const consultas = espiarBandeja();
    render(
      <MemoryRouter>
        <BandejaSupervisorPage />
      </MemoryRouter>,
    );
    await screen.findByText('SOL-2026-0150');

    await userEvent.click(screen.getByRole('tab', { name: 'En curso' }));
    await waitFor(() =>
      expect(ultima(consultas).getAll('estado')).toEqual(['ASIGNADA', 'EN_ATENCION']),
    );

    await userEvent.click(screen.getByRole('tab', { name: 'Todas' }));
    await waitFor(() => expect(ultima(consultas).has('estado')).toBe(false));
    expect(screen.getByRole('tab', { name: 'Todas' })).toHaveAttribute('aria-selected', 'true');
  });

  it('aplica los filtros de prioridad, categoría, técnico y urgencia "Vencidas"', async () => {
    const consultas = espiarBandeja();
    render(
      <MemoryRouter>
        <BandejaSupervisorPage />
      </MemoryRouter>,
    );
    await screen.findByText('SOL-2026-0150');

    await seleccionar(userEvent, await screen.findByLabelText('Prioridad'), 'Alta');
    await seleccionar(userEvent, screen.getByLabelText('Categoría'), 'Equipos de Cómputo');
    await seleccionar(userEvent, screen.getByLabelText('Técnico'), 'Carlos Ruiz');
    await seleccionar(userEvent, screen.getByLabelText('Urgencia'), 'Vencidas');

    await waitFor(() => expect(ultima(consultas).get('vencidas')).toBe('true'));
    expect(ultima(consultas).get('idPrioridad')).toBe('3');
    expect(ultima(consultas).get('idCategoria')).toBe('2');
    expect(ultima(consultas).get('idTecnico')).toBe('14');
  });

  it('busca por código o título esperando a que se deje de escribir', async () => {
    const consultas = espiarBandeja();
    render(
      <MemoryRouter>
        <BandejaSupervisorPage />
      </MemoryRouter>,
    );
    await screen.findByText('SOL-2026-0150');

    await userEvent.type(screen.getByRole('searchbox', { name: 'Buscar' }), 'wifi');
    await waitFor(() => expect(ultima(consultas).get('q')).toBe('wifi'));
    expect(consultas.filter((c) => c.has('q'))).toHaveLength(1);
  });

  // Dos páginas con filas distintas: la lista debe cambiar de verdad al paginar.
  const filaPagina = (n) => ({ ...resumenEjemplo, id: 200 + n, codigo: `SOL-2026-02${n}0` });
  const porPagina = (params) => {
    const n = Number(params.get('page') ?? 0);
    return paginaDe([filaPagina(n)], { page: n, totalPages: 3, totalElements: 41 });
  };

  it('pagina mostrando las filas de cada página y vuelve a la primera al cambiar de pestaña', async () => {
    const consultas = espiarBandeja(porPagina);
    render(
      <MemoryRouter>
        <BandejaSupervisorPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText('SOL-2026-0200')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(await screen.findByText('SOL-2026-0210')).toBeInTheDocument();
    expect(screen.queryByText('SOL-2026-0200')).not.toBeInTheDocument();
    expect(ultima(consultas).get('page')).toBe('1');

    await userEvent.click(screen.getByRole('tab', { name: 'Todas' }));
    expect(await screen.findByText('SOL-2026-0200')).toBeInTheDocument();
    expect(ultima(consultas).has('page')).toBe(false);
  });

  it('si la página actual queda vacía (p. ej. tras asignar la última fila) retrocede a la anterior', async () => {
    const consultas = espiarBandeja((params) =>
      params.get('page') === '1'
        ? paginaDe([], { page: 1, totalPages: 1, totalElements: 20 })
        : paginaDe([filaPagina(0)], { page: 0, totalPages: 2, totalElements: 21 }),
    );
    render(
      <MemoryRouter>
        <BandejaSupervisorPage />
      </MemoryRouter>,
    );
    await screen.findByText('SOL-2026-0200');

    await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByText('SOL-2026-0200')).toBeInTheDocument();
    expect(ultima(consultas).has('page')).toBe(false);
    expect(screen.queryByText('No hay solicitudes en esta vista.')).not.toBeInTheDocument();
  });

  it('el contenido va dentro de un landmark <main> con el título como encabezado', async () => {
    espiarBandeja();
    render(
      <MemoryRouter>
        <BandejaSupervisorPage />
      </MemoryRouter>,
    );
    const principal = await screen.findByRole('main');
    expect(
      within(principal).getByRole('heading', { level: 1, name: 'Bandeja de solicitudes' }),
    ).toBeInTheDocument();
  });

  it('muestra el error de la consulta y permite reintentar', async () => {
    server.use(
      http.get('*/api/v1/solicitudes', () =>
        problema(500, 'interno', 'Error', 'fallo', '/api/v1/solicitudes'),
      ),
    );
    render(
      <MemoryRouter>
        <BandejaSupervisorPage />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Ocurrió un error inesperado');

    server.use(
      http.get('*/api/v1/solicitudes', () => HttpResponse.json(paginaDe([resumenEjemplo]))),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('SOL-2026-0150')).toBeInTheDocument();
  });

  it('muestra un vacío con texto cuando la vista no tiene solicitudes', async () => {
    espiarBandeja(() => paginaDe([]));
    render(
      <MemoryRouter>
        <BandejaSupervisorPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText('No hay solicitudes en esta vista.')).toBeInTheDocument();
  });

  describe('asignación', () => {
    const registrada = {
      ...resumenEjemplo,
      estadoCodigo: 'REGISTRADA',
      estadoNombre: 'Registrada',
    };
    const regionAviso = () => document.querySelector('.region-aviso');

    // Estado por prueba: las filas asignadas dejan de aparecer en la lista, como en el API real.
    function bandejaConEstado(filas) {
      const asignadas = new Set();
      const consultas = [];
      server.use(
        http.get('*/api/v1/solicitudes', ({ request }) => {
          consultas.push(new URL(request.url).searchParams);
          return HttpResponse.json(paginaDe(filas.filter((f) => !asignadas.has(f.id))));
        }),
      );
      return { asignadas, consultas };
    }

    function espiarAcciones({ asignar } = {}) {
      const llamadas = [];
      server.use(
        http.put('*/api/v1/solicitudes/:id/:accion', async ({ params, request }) => {
          llamadas.push([params.accion, await request.json()]);
          if (params.accion === 'asignar' && asignar) return asignar(params);
          return HttpResponse.json({ id: Number(params.id) });
        }),
      );
      return llamadas;
    }

    async function abrir(codigo = 'SOL-2026-0150', verbo = 'Asignar') {
      await userEvent.click(await screen.findByRole('button', { name: `${verbo} ${codigo}` }));
      const dialogo = await screen.findByRole('dialog');
      await seleccionar(userEvent, await within(dialogo).findByLabelText('Técnico'), '14');
      return dialogo;
    }
    const enviar = (dialogo) =>
      userEvent.click(within(dialogo).getByRole('button', { name: 'Asignar' }));

    it('asigna, cierra el modal, quita la fila, anuncia y mueve el foco al título', async () => {
      const { asignadas } = bandejaConEstado([resumenEjemplo]);
      const llamadas = espiarAcciones({
        asignar: (params) => {
          asignadas.add(Number(params.id));
          return HttpResponse.json({ id: Number(params.id) });
        },
      });
      render(
        <MemoryRouter>
          <BandejaSupervisorPage />
        </MemoryRouter>,
      );
      const dialogo = await abrir();

      await enviar(dialogo);

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(llamadas).toEqual([['asignar', { idTecnico: 14 }]]);
      expect(await screen.findByText('No hay solicitudes en esta vista.')).toBeInTheDocument();
      expect(screen.queryByText('SOL-2026-0150')).not.toBeInTheDocument();
      expect(regionAviso()).toHaveTextContent('SOL-2026-0150 asignada a Carlos Ruiz.');
      await waitFor(() =>
        expect(
          screen.getByRole('heading', { level: 1, name: 'Bandeja de solicitudes' }),
        ).toHaveFocus(),
      );
    });

    it('la región de avisos existe desde el inicio y se vacía al empezar otra acción', async () => {
      bandejaConEstado([resumenEjemplo, { ...resumenEjemplo, id: 151, codigo: 'SOL-2026-0151' }]);
      espiarAcciones();
      render(
        <MemoryRouter>
          <BandejaSupervisorPage />
        </MemoryRouter>,
      );
      expect(regionAviso()).toBeInTheDocument();
      expect(regionAviso()).toBeEmptyDOMElement();
      expect(regionAviso()).not.toHaveAttribute('aria-label');

      await enviar(await abrir());
      await waitFor(() => expect(regionAviso()).toHaveTextContent('SOL-2026-0150 asignada'));

      await userEvent.click(await screen.findByRole('button', { name: 'Asignar SOL-2026-0151' }));
      expect(regionAviso()).toBeEmptyDOMElement();
    });

    it('en REGISTRADA permite cambiar la prioridad: evalúa antes de asignar', async () => {
      bandejaConEstado([registrada]);
      const llamadas = espiarAcciones();
      render(
        <MemoryRouter>
          <BandejaSupervisorPage />
        </MemoryRouter>,
      );
      const dialogo = await abrir();
      await seleccionar(userEvent, within(dialogo).getByLabelText('Prioridad definitiva'), 'Media');

      await enviar(dialogo);

      await waitFor(() => expect(llamadas).toHaveLength(2));
      expect(llamadas).toEqual([
        ['evaluar', { idPrioridad: 2 }],
        ['asignar', { idTecnico: 14 }],
      ]);
    });

    it('fuera de REGISTRADA no ofrece prioridad ni llama a evaluar (el API solo la admite ahí)', async () => {
      bandejaConEstado([resumenEjemplo]);
      const llamadas = espiarAcciones();
      render(
        <MemoryRouter>
          <BandejaSupervisorPage />
        </MemoryRouter>,
      );
      const dialogo = await abrir();
      expect(within(dialogo).queryByLabelText('Prioridad definitiva')).not.toBeInTheDocument();

      await enviar(dialogo);

      await waitFor(() => expect(llamadas).toHaveLength(1));
      expect(llamadas[0]).toEqual(['asignar', { idTecnico: 14 }]);
    });

    it('permite reasignar una solicitud en atención', async () => {
      bandejaConEstado([{ ...resumenEjemplo, estadoCodigo: 'EN_ATENCION' }]);
      const llamadas = espiarAcciones();
      render(
        <MemoryRouter>
          <BandejaSupervisorPage />
        </MemoryRouter>,
      );

      await enviar(await abrir('SOL-2026-0150', 'Reasignar'));

      await waitFor(() => expect(llamadas).toEqual([['asignar', { idTecnico: 14 }]]));
    });

    describe('fallo parcial (evaluar bien, asignar falla)', () => {
      const falla = () => problema(409, 'transicion-invalida', 'Conflicto', 'Ya cambió.', '/x');

      async function fallarAsignando() {
        const { consultas } = bandejaConEstado([registrada]);
        const llamadas = espiarAcciones({ asignar: falla });
        render(
          <MemoryRouter>
            <BandejaSupervisorPage />
          </MemoryRouter>,
        );
        const dialogo = await abrir();
        await seleccionar(
          userEvent,
          within(dialogo).getByLabelText('Prioridad definitiva'),
          'Media',
        );
        await enviar(dialogo);
        await within(dialogo).findByRole('alert');
        return { consultas, llamadas, dialogo };
      }

      it('refresca la lista, mantiene el modal con el error y al reintentar no repite evaluar', async () => {
        const { consultas, llamadas, dialogo } = await fallarAsignando();
        await waitFor(() => expect(consultas.length).toBeGreaterThan(1));
        expect(within(dialogo).getByRole('alert')).toHaveTextContent('ya cambió de estado');

        await enviar(dialogo);
        await waitFor(() => expect(llamadas.filter(([a]) => a === 'asignar')).toHaveLength(2));
        expect(llamadas.filter(([a]) => a === 'evaluar')).toHaveLength(1);
      });

      it('al cerrar el modal se olvida lo evaluado: reabrir vuelve a evaluar', async () => {
        const { llamadas, dialogo } = await fallarAsignando();
        await userEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

        const otro = await abrir();
        await seleccionar(userEvent, within(otro).getByLabelText('Prioridad definitiva'), 'Media');
        await enviar(otro);

        await waitFor(() => expect(llamadas.filter(([a]) => a === 'evaluar')).toHaveLength(2));
      });
    });

    it('mantiene el modal abierto y muestra el error si el servidor rechaza', async () => {
      bandejaConEstado([resumenEjemplo]);
      espiarAcciones({
        asignar: () => problema(409, 'transicion-invalida', 'Conflicto', 'Ya fue asignada.', '/x'),
      });
      render(
        <MemoryRouter>
          <BandejaSupervisorPage />
        </MemoryRouter>,
      );
      const dialogo = await abrir();

      await enviar(dialogo);

      expect(await within(dialogo).findByRole('alert')).toHaveTextContent(
        'Esta solicitud ya cambió de estado',
      );
    });
  });
});

// #431: periodo, urgencia, orden por vencimiento y filtros en la URL.
describe('BandejaSupervisorPage · filtros de fecha y urgencia (#431)', () => {
  let ubicacion;
  function Sonda() {
    ubicacion = useLocation();
    return null;
  }
  const renderConUrl = (url = '/bandeja') =>
    render(
      <MemoryRouter initialEntries={[url]}>
        <Sonda />
        <BandejaSupervisorPage />
      </MemoryRouter>,
    );

  it('"Último día" y "Por vencer" envían hoy como desde/hasta y porVencer=true', async () => {
    const consultas = espiarBandeja();
    renderConUrl();
    await screen.findByText('SOL-2026-0150');

    await userEvent.click(screen.getByRole('radio', { name: 'Último día' }));
    await seleccionar(userEvent, screen.getByLabelText('Urgencia'), 'Por vencer');

    await waitFor(() => expect(ultima(consultas).get('porVencer')).toBe('true'));
    const consulta = ultima(consultas);
    expect(consulta.get('desde')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(consulta.get('desde')).toBe(consulta.get('hasta'));
    expect(consulta.has('vencidas')).toBe(false);
    expect(ubicacion.search).toContain('periodo=dia');
    expect(ubicacion.search).toContain('urgencia=porVencer');
  });

  it('ordena por vencimiento desde la cabecera SLA', async () => {
    const consultas = espiarBandeja();
    renderConUrl();
    await screen.findByText('SOL-2026-0150');

    await userEvent.click(screen.getByRole('button', { name: 'SLA' }));

    await waitFor(() => expect(ultima(consultas).get('sort')).toBe('fechaLimiteSla,asc'));
    expect(screen.getByRole('columnheader', { name: 'SLA' })).toHaveAttribute(
      'aria-sort',
      'ascending',
    );
  });

  it('recarga con los filtros de la URL y los muestra como chips que se pueden quitar', async () => {
    const consultas = espiarBandeja();
    renderConUrl(
      '/bandeja?pestana=todas&periodo=personalizado&desde=2026-11-01&hasta=2026-11-07&urgencia=vencidas&idPrioridad=3',
    );
    await screen.findByText('SOL-2026-0150');

    expect(consultas[0].get('desde')).toBe('2026-11-01');
    expect(consultas[0].get('vencidas')).toBe('true');
    expect(consultas[0].has('estado')).toBe(false);
    expect(screen.getByRole('tab', { name: 'Todas' })).toHaveAttribute('aria-selected', 'true');
    expect(
      screen.getByRole('button', { name: 'Quitar filtro Periodo: 1 al 7 de noviembre' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Quitar filtro Urgencia: Vencidas' })).toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: 'Quitar filtro Urgencia: Vencidas' }));
    await waitFor(() => expect(ultima(consultas).has('vencidas')).toBe(false));
    expect(ultima(consultas).get('idPrioridad')).toBe('3');

    await userEvent.click(screen.getByRole('button', { name: 'Limpiar todos los filtros' }));
    await waitFor(() => expect(ultima(consultas).has('desde')).toBe(false));
    expect(ultima(consultas).has('idPrioridad')).toBe(false);
    expect(ubicacion.search).toBe('?pestana=todas');
  });

  it('llegar con un estado (desde el dashboard) consulta solo ese estado', async () => {
    const consultas = espiarBandeja();
    renderConUrl('/bandeja?pestana=todas&estado=EN_ATENCION&periodo=semana');
    await screen.findByText('SOL-2026-0150');

    expect(consultas[0].getAll('estado')).toEqual(['EN_ATENCION']);
    expect(screen.getByRole('button', { name: 'Quitar filtro Estado: En atención' })).toBeVisible();

    await userEvent.click(screen.getByRole('tab', { name: 'En curso' }));
    await waitFor(() =>
      expect(ultima(consultas).getAll('estado')).toEqual(['ASIGNADA', 'EN_ATENCION']),
    );
    expect(ubicacion.search).not.toContain('estado=EN_ATENCION');
  });

  it('un rango con desde posterior a hasta no consulta y anuncia el error', async () => {
    const consultas = espiarBandeja();
    renderConUrl('/bandeja?periodo=personalizado&desde=2026-11-01&hasta=2026-11-07');
    await screen.findByText('SOL-2026-0150');
    const antes = consultas.length;

    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-11-20' } });

    expect(await screen.findByRole('alert')).toHaveTextContent('no puede ser posterior');
    expect(consultas).toHaveLength(antes);
  });

  it('"Más fechas" envía resolución, cierre y SLA con los nombres del API y los muestra como chips', async () => {
    const consultas = espiarBandeja();
    renderConUrl('/bandeja?pestana=todas');
    await screen.findByText('SOL-2026-0150');

    const mas = screen.getByRole('button', { name: 'Más fechas' });
    expect(mas).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('group', { name: 'Fecha de resolución' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Solo hay fecha de resolución/)).not.toBeInTheDocument();

    await userEvent.click(mas);
    expect(mas).toHaveAttribute('aria-expanded', 'true');
    for (const [nombre, atajo] of [
      ['Fecha de resolución', 'Último día'],
      ['Fecha de cierre', 'Última semana'],
      ['Fecha límite de SLA', 'Último mes'],
    ]) {
      const grupo = screen.getByRole('group', { name: nombre });
      await userEvent.click(within(grupo).getByRole('radio', { name: atajo }));
    }

    await waitFor(() => expect(ultima(consultas).has('limiteDesde')).toBe(true));
    const consulta = ultima(consultas);
    expect(consulta.get('resueltaDesde')).toBe(consulta.get('resueltaHasta'));
    expect(consulta.get('cerradaDesde')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(consulta.get('limiteHasta')).toBe(consulta.get('resueltaHasta'));
    expect(consulta.has('desde')).toBe(false);
    expect(consulta.has('estado')).toBe(false);
    expect(ubicacion.search).toContain('resPeriodo=dia');
    expect(ubicacion.search).toContain('cerPeriodo=semana');
    expect(ubicacion.search).toContain('limPeriodo=mes');
    expect(screen.getByText(/^Solo hay fecha de resolución/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /^Quitar filtro Cerrada: / }));
    await waitFor(() => expect(ultima(consultas).has('cerradaDesde')).toBe(false));
    expect(ultima(consultas).has('resueltaDesde')).toBe(true);

    await userEvent.click(screen.getByRole('button', { name: 'Limpiar todos los filtros' }));
    await waitFor(() => expect(ultima(consultas).has('limiteDesde')).toBe(false));
    expect(ultima(consultas).has('resueltaDesde')).toBe(false);
    expect(ubicacion.search).not.toContain('Periodo');
  });

  it('restaura de la URL los rangos, abre "Más fechas" y ofrece chips quitables', async () => {
    const consultas = espiarBandeja();
    renderConUrl(
      '/bandeja?pestana=todas&resPeriodo=personalizado&resDesde=2026-11-01&resHasta=2026-11-07&limPeriodo=semana',
    );
    await screen.findByText('SOL-2026-0150');

    expect(consultas[0].get('resueltaDesde')).toBe('2026-11-01');
    expect(consultas[0].get('resueltaHasta')).toBe('2026-11-07');
    expect(consultas[0].has('limiteDesde')).toBe(true);
    expect(screen.getByRole('button', { name: 'Más fechas' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(
      screen.getByRole('button', { name: 'Quitar filtro Resuelta: 1 al 7 de noviembre' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Quitar filtro Límite SLA: / })).toBeVisible();
    expect(screen.getByRole('button', { name: /^Filtros \(2 activos\)/ })).toBeInTheDocument();
  });

  it('con un estado elegido no muestra la ayuda de fecha de resolución', async () => {
    espiarBandeja();
    renderConUrl('/bandeja?pestana=todas&estado=RESUELTA&cerPeriodo=mes');
    await screen.findByText('SOL-2026-0150');
    expect(screen.queryByText(/Solo hay fecha de resolución/)).not.toBeInTheDocument();
  });

  it('un rango de cierre con desde posterior a hasta no consulta y anuncia el error', async () => {
    const consultas = espiarBandeja();
    renderConUrl('/bandeja?cerPeriodo=personalizado&cerDesde=2026-11-01&cerHasta=2026-11-07');
    await screen.findByText('SOL-2026-0150');
    const antes = consultas.length;

    const grupo = screen.getByRole('group', { name: 'Fecha de cierre' }).closest('.rango-fechas');
    fireEvent.change(within(grupo).getByLabelText('Desde'), { target: { value: '2026-11-20' } });

    expect(await within(grupo).findByRole('alert')).toHaveTextContent('no puede ser posterior');
    expect(within(grupo).getByLabelText('Desde')).toBeInvalid();
    expect(consultas).toHaveLength(antes);
  });

  it('sin resultados con filtros ofrece "Limpiar filtros"', async () => {
    espiarBandeja((params) => paginaDe(params.has('porVencer') ? [] : [resumenEjemplo]));
    renderConUrl('/bandeja?pestana=todas&urgencia=porVencer');

    await screen.findByText('No hay solicitudes con estos filtros');
    await userEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
    await screen.findByText('SOL-2026-0150');
  });

  it('el indicador "Por vencer" sale del `porVencer` del API, no de un umbral fijo', async () => {
    espiarBandeja(() =>
      paginaDe([
        {
          ...resumenEjemplo,
          vencida: false,
          porVencer: true,
          fechaLimiteSla: '2100-01-01T00:00:00',
        },
      ]),
    );
    renderConUrl();
    const fila = (await screen.findByText('SOL-2026-0150')).closest('tr');
    expect(fila.querySelector('[data-sla]')).toHaveAttribute('data-sla', 'porVencer');
  });
});
