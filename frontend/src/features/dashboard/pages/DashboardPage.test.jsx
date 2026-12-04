import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useEffect } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { server } from '../../../test/server.js';
import { AuthProvider, STORAGE_KEY } from '../../auth/AuthContext.jsx';
import DashboardPage from './DashboardPage.jsx';
import { seleccionar, esperarOpcion } from '../../../test/seleccionar.js';

afterEach(() => {
  server.events.removeAllListeners();
  vi.restoreAllMocks();
  localStorage.clear();
});

let ubicacion;
function Sonda() {
  const actual = useLocation();
  // Fuera del render: aquí sí se puede escribir la variable del módulo.
  useEffect(() => {
    ubicacion = actual;
  });
  return null;
}

// Monta la página con una sesión del rol indicado (el guardia de rol lee `useAuth`). Los filtros
// viven en la URL, así que `url` permite entrar con ellos ya puestos (F5 o enlace compartido).
function renderizar(rol = 'TECNICO', url = '/dashboard') {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ token: 'token-de-prueba', usuario: { id: 1, nombre: 'Ana', rol } }),
  );
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Sonda />
      <AuthProvider>
        <Routes>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/bandeja" element={<p>Bandeja de solicitudes</p>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

const TITULOS_GRAFICOS = [
  'Solicitudes por categoría',
  'Solicitudes por prioridad',
  'Solicitudes por responsable',
  'Solicitudes por estado',
];

// Espera a que todos los widgets terminen de cargar.
async function esperarCarga() {
  await waitFor(() => expect(screen.queryAllByText(/^Cargando/)).toHaveLength(0));
}

function fallar(ruta, status = 500) {
  server.use(
    http.get(`*/api/v1/dashboard/${ruta}`, () =>
      HttpResponse.json({ status, traceId: 'trace-1' }, { status }),
    ),
  );
}

// Registra las peticiones al dashboard (el listener se limpia al terminar cada prueba).
function registrarPeticiones() {
  const urls = [];
  server.events.on('request:start', ({ request }) => {
    const url = new URL(request.url);
    if (url.pathname.includes('/dashboard/')) urls.push(url);
  });
  return urls;
}

describe('DashboardPage', () => {
  it('[US-12 UAT-10] muestra el h1, el periodo "Último mes" y los widgets', async () => {
    renderizar();
    await esperarCarga();

    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Último mes' })).toBeChecked();
    expect(screen.queryByRole('button', { name: 'Aplicar' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Indicadores clave' })).toBeInTheDocument();
    for (const titulo of TITULOS_GRAFICOS) {
      expect(screen.getByRole('heading', { level: 2, name: titulo })).toBeInTheDocument();
    }
  });

  it('[US-12 CA-11] mientras carga, cada widget muestra su propio aviso de carga', async () => {
    renderizar();

    expect(
      screen
        .getAllByRole('status')
        .map((a) => a.textContent)
        .filter((texto) => texto.startsWith('Cargando')),
    ).toEqual([
      'Cargando Indicadores clave…',
      'Cargando Tendencia de solicitudes…',
      'Cargando Solicitudes por categoría…',
      'Cargando Solicitudes por prioridad…',
      'Cargando Solicitudes por responsable…',
      'Cargando Solicitudes por estado…',
      'Cargando Solicitudes vencidas…',
    ]);
    await esperarCarga();
  });

  it('[US-12 CA-1] los KPIs y los gráficos muestran las cifras del backend', async () => {
    renderizar();
    await esperarCarga();

    expect(screen.getByRole('group', { name: 'Registradas' })).toHaveTextContent('150');
    expect(screen.getByRole('list', { name: 'Leyenda: Solicitudes por estado' })).toHaveTextContent(
      'En atención',
    );
    expect(
      screen.getByRole('list', { name: 'Leyenda: Solicitudes por responsable' }),
    ).toHaveTextContent('Carlos Ruiz');
  });

  it('[US-12 CA-11] con MTTR null la página muestra "—" en ese KPI', async () => {
    server.use(
      http.get('*/api/v1/dashboard/kpis', () =>
        HttpResponse.json({
          registradas: 0,
          pendientes: 0,
          atendidas: 0,
          vencidas: 0,
          mttrHoras: null,
        }),
      ),
    );
    renderizar();
    await esperarCarga();

    expect(
      within(screen.getByRole('group', { name: 'Tiempo medio de resolución' })).getByText('—'),
    ).toBeInTheDocument();
  });

  it('[US-12 CA-10] si un widget falla, solo ese muestra el error y los demás siguen', async () => {
    fallar('por-estado');
    renderizar();
    await esperarCarga();

    const alerta = screen.getByRole('alert');
    expect(alerta).toHaveTextContent('trace-1');
    expect(screen.getByRole('region', { name: 'Solicitudes por estado' })).toContainElement(alerta);
    expect(screen.getByRole('heading', { name: 'Solicitudes por categoría' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Registradas' })).toHaveTextContent('150');
  });

  it('[US-12 CA-10] si fallan los KPIs con 403, los gráficos siguen y no hay Reintentar', async () => {
    fallar('kpis', 403);
    renderizar();
    await esperarCarga();

    expect(screen.getByRole('alert')).toHaveTextContent('No tienes permiso');
    expect(screen.queryByRole('button', { name: /Reintentar/ })).toBeNull();
    for (const titulo of TITULOS_GRAFICOS) {
      expect(screen.getByRole('heading', { name: titulo })).toBeInTheDocument();
    }
  });

  it('[US-12 CA-10] Reintentar vuelve a pedir solo ese widget y lo recupera', async () => {
    let llamadasEstado = 0;
    let llamadasKpis = 0;
    server.use(
      http.get('*/api/v1/dashboard/kpis', () => {
        llamadasKpis += 1;
        return HttpResponse.json({ registradas: 1 });
      }),
      http.get('*/api/v1/dashboard/por-estado', () => {
        llamadasEstado += 1;
        return llamadasEstado === 1
          ? HttpResponse.json({ status: 500 }, { status: 500 })
          : HttpResponse.json([{ nombre: 'REGISTRADA', valor: 4, colorHex: '#6B7280' }]);
      }),
    );
    renderizar();
    await esperarCarga();

    await userEvent.click(
      screen.getByRole('button', { name: 'Reintentar: Solicitudes por estado' }),
    );

    expect(
      await screen.findByRole('list', { name: 'Leyenda: Solicitudes por estado' }),
    ).toHaveTextContent('Registrada');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(llamadasEstado).toBe(2);
    expect(llamadasKpis).toBe(1);
  });

  it('[US-12 CA-11] un gráfico sin datos muestra su estado vacío sin romper los demás', async () => {
    server.use(http.get('*/api/v1/dashboard/por-responsable', () => HttpResponse.json([])));
    renderizar();
    await esperarCarga();

    const tarjeta = screen.getByRole('region', { name: 'Solicitudes por responsable' });
    expect(within(tarjeta).getByText('Sin datos para mostrar.')).toBeInTheDocument();
    expect(screen.getAllByText('Sin datos para mostrar.')).toHaveLength(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('[US-12 CA-10] sin conexión muestra el microcopy de UX §9', async () => {
    server.use(http.get('*/api/v1/dashboard/por-categoria', () => HttpResponse.error()));
    renderizar();
    await esperarCarga();

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Sin conexión. Revisa tu internet e inténtalo de nuevo.',
    );
  });

  it('[US-12 UAT-10] sin filtros pide los siete endpoints con el último mes (hoy en Lima)', async () => {
    const urls = registrarPeticiones();
    renderizar();
    await esperarCarga();

    expect(urls.map((u) => u.pathname.split('/').pop()).sort()).toEqual([
      'kpis',
      'por-categoria',
      'por-estado',
      'por-prioridad',
      'por-responsable',
      'tendencia',
      'vencidas',
    ]);
    for (const url of urls) {
      expect(url.searchParams.get('desde')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(url.searchParams.get('hasta')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(url.searchParams.has('comparar')).toBe(false);
    }
    const kpis = urls.find((u) => u.pathname.endsWith('/kpis'));
    expect(kpis.searchParams.get('desde') < kpis.searchParams.get('hasta')).toBe(true);
  });

  it('[#432] cambiar el periodo recarga los widgets sin botón y lo escribe en la URL', async () => {
    renderizar();
    await esperarCarga();
    const urls = registrarPeticiones();

    await userEvent.click(screen.getByRole('radio', { name: 'Última semana' }));
    await esperarCarga();

    expect(urls).toHaveLength(7);
    expect(ubicacion.search).toBe('?periodo=semana');
    expect(screen.getByRole('radio', { name: 'Última semana' })).toBeChecked();
  });

  it('[#432] entra con los filtros de la URL (F5) y los muestra como chips', async () => {
    const urls = registrarPeticiones();
    renderizar(
      'TECNICO',
      '/dashboard?periodo=personalizado&desde=2026-10-01&hasta=2026-10-03&idCategoria=2&soloVencidas=1',
    );
    await esperarCarga();

    expect(urls).toHaveLength(7);
    for (const url of urls) {
      expect(url.searchParams.get('desde')).toBe('2026-10-01');
      expect(url.searchParams.get('hasta')).toBe('2026-10-03');
      expect(url.searchParams.get('idCategoria')).toBe('2');
      expect(url.searchParams.get('soloVencidas')).toBe('true');
    }
    expect(screen.getByText(/^Mostrando:/)).toHaveTextContent('Mostrando: 1 al 3 de octubre');
    expect(screen.getByRole('button', { name: 'Quitar filtro Solo vencidas' })).toBeVisible();
  });

  it('[#432] quitar un chip recarga sin ese filtro y "Limpiar" vuelve al último mes', async () => {
    renderizar('TECNICO', '/dashboard?periodo=semana&idPrioridad=3&estado=RESUELTA');
    await esperarCarga();
    const urls = registrarPeticiones();

    await userEvent.click(screen.getByRole('button', { name: 'Quitar filtro Estado: Resuelta' }));
    await esperarCarga();
    expect(urls.some((u) => u.searchParams.has('estado'))).toBe(false);
    expect(urls.every((u) => u.searchParams.get('idPrioridad') === '3')).toBe(true);
    expect(ubicacion.search).toBe('?periodo=semana&idPrioridad=3');

    await userEvent.click(screen.getByRole('button', { name: 'Limpiar todos los filtros' }));
    await esperarCarga();
    expect(ubicacion.search).toBe('');
    expect(screen.getByRole('radio', { name: 'Último mes' })).toBeChecked();
  });

  it('[#432] con un rango inválido no se vuelve a pedir nada y se anuncia el error', async () => {
    renderizar('TECNICO', '/dashboard?periodo=personalizado&desde=2026-10-01&hasta=2026-10-03');
    await esperarCarga();
    const urls = registrarPeticiones();

    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-10-05' } });

    expect(await screen.findByRole('alert')).toHaveTextContent('no puede ser posterior');
    expect(urls).toEqual([]);
    expect(screen.getByText(/^Mostrando:/)).toHaveTextContent('Mostrando: 1 al 3 de octubre');
  });

  it('[#432] "Comparar con el periodo anterior" pide comparar=true solo a los KPIs y muestra variaciones', async () => {
    server.use(
      http.get('*/api/v1/dashboard/kpis', ({ request }) =>
        HttpResponse.json({
          registradas: 150,
          pendientes: 45,
          atendidas: 98,
          porcentajeResueltas: 70.5,
          mttrHoras: 24.5,
          vencidas: 7,
          resueltasEnPeriodo: 88,
          cumplimientoSla: 82.5,
          ...(new URL(request.url).searchParams.get('comparar') === 'true'
            ? {
                anterior: {
                  desde: '2026-09-09',
                  hasta: '2026-10-08',
                  registradas: 120,
                  pendientes: 50,
                  atendidas: 80,
                  porcentajeResueltas: 60,
                  mttrHoras: 30,
                  vencidas: 10,
                  resueltasEnPeriodo: 70,
                  cumplimientoSla: 70,
                },
                variacion: { registradas: 25, pendientes: -10, vencidas: -30 },
              }
            : {}),
        }),
      ),
    );
    renderizar();
    await esperarCarga();
    const urls = registrarPeticiones();

    await userEvent.click(screen.getByLabelText('Comparar con el periodo anterior'));
    await esperarCarga();

    expect(urls).toHaveLength(1);
    expect(urls[0].pathname.endsWith('/kpis')).toBe(true);
    expect(urls[0].searchParams.get('comparar')).toBe('true');
    const registradas = screen.getByRole('group', { name: 'Registradas' });
    expect(within(registradas).getByText('+25 %')).toBeVisible();
    expect(within(registradas).getByText('Periodo anterior: 120')).toBeVisible();
    expect(screen.getByText(/Comparando con el periodo anterior: 9 de septiembre/)).toBeVisible();
    expect(ubicacion.search).toBe('?comparar=1');
  });

  it('[#432] muestra "resueltas en el periodo" y el cumplimiento del SLA', async () => {
    renderizar();
    await esperarCarga();

    expect(screen.getByRole('group', { name: 'Resueltas en el periodo' })).toHaveTextContent('88');
    expect(screen.getByRole('group', { name: 'Cumplimiento del SLA' })).toHaveTextContent('82.5%');
  });

  it('[#432] el selector de granularidad cambia solo la tendencia', async () => {
    renderizar();
    await esperarCarga();
    expect(screen.getByRole('region', { name: 'Tendencia de solicitudes' })).toBeInTheDocument();
    const urls = registrarPeticiones();

    await seleccionar(userEvent, screen.getByLabelText('Agrupar la tendencia'), 'Por semana');
    await esperarCarga();

    expect(urls).toHaveLength(1);
    expect(urls[0].pathname.endsWith('/tendencia')).toBe(true);
    expect(urls[0].searchParams.get('granularidad')).toBe('semana');
    expect(ubicacion.search).toBe('?granularidad=semana');
  });

  it('[#432] la tendencia por defecto pide granularidad=dia', async () => {
    const urls = registrarPeticiones();
    renderizar();
    await esperarCarga();

    const tendencia = urls.find((u) => u.pathname.endsWith('/tendencia'));
    expect(tendencia.searchParams.get('granularidad')).toBe('dia');
  });

  it('[#432] elegir una fila del gráfico por estado lleva a la bandeja con estado y periodo', async () => {
    renderizar('SUPERVISOR', '/dashboard?periodo=semana&idCategoria=2');
    await esperarCarga();

    await userEvent.click(
      screen.getByRole('button', { name: 'Ver solicitudes en estado En atención' }),
    );

    expect(await screen.findByText('Bandeja de solicitudes')).toBeInTheDocument();
    expect(ubicacion.pathname).toBe('/bandeja');
    const params = new URLSearchParams(ubicacion.search);
    expect(Object.fromEntries(params)).toEqual({
      pestana: 'todas',
      estado: 'EN_ATENCION',
      periodo: 'semana',
      idCategoria: '2',
    });
  });

  describe('visibilidad por rol (RN-16, DASH-15)', () => {
    // Todas las peticiones a dashboard y áreas (pathname + query).
    function registrarTodas() {
      const rutas = [];
      server.events.on('request:start', ({ request }) => {
        const url = new URL(request.url);
        if (/\/(dashboard|areas)/.test(url.pathname)) rutas.push(url.pathname + url.search);
      });
      return rutas;
    }

    it('[DASH-15 CA-4] ADMIN ve el filtro Área con las áreas de GET /areas', async () => {
      renderizar('ADMIN');

      await esperarOpcion(await screen.findByLabelText('Área'), 'Infraestructura');
      expect(screen.getByLabelText('Área')).toHaveAttribute('data-valor', '');
      await esperarCarga();
    });

    it.each(['TECNICO', 'SUPERVISOR'])(
      '[DASH-15 CA-4] %s no ve el filtro Área, no pide /areas y nunca envía idArea',
      async (rol) => {
        const rutas = registrarTodas();
        renderizar(rol);
        await esperarCarga();

        expect(screen.queryByLabelText('Área')).not.toBeInTheDocument();
        expect(rutas.some((r) => r.includes('/areas'))).toBe(false);
        expect(rutas).toHaveLength(7);
        expect(rutas.some((r) => r.includes('idArea'))).toBe(false);
      },
    );

    it('[DASH-15 CA-4] ADMIN con un área elegida la envía en todos los widgets, sin botón Aplicar', async () => {
      const urls = registrarPeticiones();
      renderizar('ADMIN');
      await esperarCarga();
      urls.length = 0;

      await seleccionar(userEvent, await screen.findByLabelText('Área'), 'Infraestructura');
      await esperarCarga();

      expect(urls).toHaveLength(7);
      expect(urls.every((u) => u.searchParams.get('idArea') === '2')).toBe(true);
      expect(ubicacion.search).toBe('?idArea=2');
      expect(
        screen.getByRole('button', { name: 'Quitar filtro Área: Infraestructura' }),
      ).toBeVisible();
    });

    it('[DASH-15 CA-4] ADMIN sin elegir área (o con la URL de otro rol) no envía idArea', async () => {
      const urls = registrarPeticiones();
      renderizar('ADMIN');
      await esperarCarga();
      await esperarOpcion(await screen.findByLabelText('Área'), 'Infraestructura');

      expect(urls.some((u) => u.searchParams.has('idArea'))).toBe(false);
    });

    it('[DASH-15 CA-4] un supervisor con ?idArea en la URL no la envía (RN-16)', async () => {
      const urls = registrarPeticiones();
      renderizar('SUPERVISOR', '/dashboard?idArea=2');
      await esperarCarga();

      expect(urls.some((u) => u.searchParams.has('idArea'))).toBe(false);
    });

    it('[DASH-15 CA-4] si GET /areas falla, ADMIN ve el aviso y el dashboard sigue funcionando', async () => {
      server.use(
        http.get('*/api/v1/areas', () => HttpResponse.json({ status: 500 }, { status: 500 })),
      );
      renderizar('ADMIN');
      await esperarCarga();

      expect(await screen.findByText('No se pudieron cargar las áreas.')).toBeInTheDocument();
      expect(screen.getByRole('region', { name: 'Indicadores clave' })).toBeInTheDocument();
    });

    it.each(['ESTUDIANTE'])(
      '[DASH-15 CA-4] %s recibe un mensaje de acceso no permitido sin ninguna petición',
      async (rol) => {
        const rutas = registrarTodas();
        const fetchEspia = vi.spyOn(globalThis, 'fetch');
        renderizar(rol);

        const titulo = await screen.findByRole('heading', {
          level: 1,
          name: 'Acceso no permitido',
        });
        expect(titulo).toHaveFocus();
        expect(
          screen.getByText('Tu rol no tiene acceso al dashboard.', { exact: false }),
        ).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'Dashboard' })).not.toBeInTheDocument();
        expect(screen.queryByRole('radio', { name: 'Último mes' })).not.toBeInTheDocument();
        // Vacía las promesas pendientes: si algo hubiera pedido datos, ya habría salido.
        await act(async () => {
          await Promise.resolve();
        });
        expect(fetchEspia).not.toHaveBeenCalled();
        expect(rutas).toEqual([]);
      },
    );
  });
});
