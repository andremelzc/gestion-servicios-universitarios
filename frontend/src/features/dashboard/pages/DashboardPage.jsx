import { useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext.jsx';
import { dashboardApi } from '../../../services/dashboard.api.js';
import { PaginaCargando } from '../../../components/ui/Skeleton.jsx';
import PageHeader from '../../../components/ui/PageHeader.jsx';
import CategoriaPieChart from '../components/CategoriaPieChart.jsx';
import EstadoBarChart from '../components/EstadoBarChart.jsx';
import FiltrosDashboard from '../components/FiltrosDashboard.jsx';
import KpiResumen from '../components/KpiResumen.jsx';
import PrioridadBarChart from '../components/PrioridadBarChart.jsx';
import ResponsableBarChart from '../components/ResponsableBarChart.jsx';
import WidgetDashboard from '../components/WidgetDashboard.jsx';
import VencidasWidget from '../components/VencidasWidget.jsx';
import TendenciaChart from '../components/TendenciaChart.jsx';
import { useAreas } from '../hooks/useAreas.js';
import useFiltrosDashboard, { GRANULARIDADES } from '../hooks/useFiltrosDashboard.js';
import useCatalogosBandeja from '../../gestion/hooks/useCatalogosBandeja.js';
import Select from '../../../components/ui/Select.jsx';
import { urlBandeja } from '../urlBandeja.js';
import './DashboardPage.css';

// Roles con acceso al dashboard (api-rest §3.4: T, S, D); solo el ESTUDIANTE recibe 403.
const ROLES_CON_DASHBOARD = ['TECNICO', 'SUPERVISOR', 'ADMIN'];

/**
 * Dashboard (US-12, W-08). Cada widget carga por su cuenta (no hay `Promise.all`): uno que falle
 * o tarde no bloquea al resto.
 *
 * Visibilidad por rol (RN-16, DASH-15): esta guardia es solo comodidad de UI (el backend responde
 * 403 y acota el alcance). Un rol sin acceso ve un aviso y no se monta ningún widget, así que no
 * se hace ninguna petición. La ruta se restringe en el router (AUTH-18), no aquí.
 */
export default function DashboardPage() {
  const { isLoading, usuario } = useAuth();

  if (isLoading) {
    return <PaginaCargando />;
  }
  if (!ROLES_CON_DASHBOARD.includes(usuario?.rol)) return <AccesoNoPermitido />;
  return <DashboardContenido esAdmin={usuario.rol === 'ADMIN'} />;
}

// Mismo texto y foco que la página 403 del router (UX §9, "Sin permiso").
function AccesoNoPermitido() {
  const tituloRef = useRef(null);

  useEffect(() => {
    tituloRef.current?.focus();
  }, []);

  return (
    <main className="dashboard-page">
      <h1 ref={tituloRef} tabIndex={-1}>
        Acceso no permitido
      </h1>
      <p>Tu rol no tiene acceso al dashboard. Puedes seguir usando Mis solicitudes.</p>
    </main>
  );
}

// El filtro Área existe solo para ADMIN (RN-16): supervisor y técnico quedan acotados por el
// backend, así que para ellos no se pide `/areas` ni se envía `idArea`. Los filtros viven en la URL
// (`useFiltrosDashboard`), con "Último mes" por defecto, y se aplican sin botón.
function DashboardContenido({ esAdmin }) {
  const navegar = useNavigate();
  const filtrosUrl = useFiltrosDashboard({ esAdmin });
  const { areas, error: errorAreas } = useAreas(esAdmin);
  const catalogos = useCatalogosBandeja();

  // Mismo objeto mientras no cambie su contenido: los widgets lo usan como dependencia de su efecto.
  const clave = JSON.stringify(filtrosUrl.filtros);
  const filtros = useMemo(() => JSON.parse(clave), [clave]);
  const filtrosKpis = useMemo(
    () => ({ ...filtros, ...(filtrosUrl.comparar ? { comparar: true } : {}) }),
    [filtros, filtrosUrl.comparar],
  );
  const filtrosTendencia = useMemo(
    () => ({ ...filtros, granularidad: filtrosUrl.granularidad }),
    [filtros, filtrosUrl.granularidad],
  );

  return (
    <main className="dashboard-page">
      <PageHeader
        titulo="Dashboard"
        descripcion="Indicadores y gráficos de las solicitudes del período."
        icono="chart"
      />
      <FiltrosDashboard
        filtros={filtrosUrl}
        catalogos={catalogos}
        areas={esAdmin ? areas : undefined}
        errorAreas={esAdmin && errorAreas ? 'No se pudieron cargar las áreas.' : undefined}
      />

      <WidgetDashboard
        titulo="Indicadores clave"
        cargar={dashboardApi.kpis}
        filtros={filtrosKpis}
        compacto
      >
        {(datos) => <KpiResumen datos={datos} comparar={filtrosUrl.comparar} />}
      </WidgetDashboard>

      <div className="dashboard-page__tendencia">
        <label className="panel-filtros__campo dashboard-page__granularidad">
          Agrupar la tendencia
          <Select
            value={filtrosUrl.granularidad}
            onChange={(e) => filtrosUrl.cambiar({ granularidad: e.target.value })}
          >
            {GRANULARIDADES.map(({ id, nombre }) => (
              <option key={id} value={id}>
                {nombre}
              </option>
            ))}
          </Select>
        </label>
        <WidgetDashboard
          titulo="Tendencia de solicitudes"
          cargar={dashboardApi.tendencia}
          filtros={filtrosTendencia}
        >
          {(datos) => (
            <TendenciaChart datos={datos} granularidad={filtrosUrl.granularidad} nivelTitulo={2} />
          )}
        </WidgetDashboard>
      </div>

      <div className="dashboard-page__graficos">
        <WidgetDashboard
          titulo="Solicitudes por categoría"
          cargar={dashboardApi.porCategoria}
          filtros={filtros}
        >
          {(datos) => <CategoriaPieChart datos={datos} nivelTitulo={2} />}
        </WidgetDashboard>
        <WidgetDashboard
          titulo="Solicitudes por prioridad"
          cargar={dashboardApi.porPrioridad}
          filtros={filtros}
        >
          {(datos) => <PrioridadBarChart datos={datos} nivelTitulo={2} />}
        </WidgetDashboard>
        <WidgetDashboard
          titulo="Solicitudes por responsable"
          cargar={dashboardApi.porResponsable}
          filtros={filtros}
        >
          {(datos) => <ResponsableBarChart datos={datos} nivelTitulo={2} />}
        </WidgetDashboard>
        <WidgetDashboard
          titulo="Solicitudes por estado"
          cargar={dashboardApi.porEstado}
          filtros={filtros}
        >
          {(datos) => (
            <EstadoBarChart
              datos={datos}
              nivelTitulo={2}
              onSeleccionar={(codigo) => navegar(urlBandeja(codigo, filtrosUrl))}
            />
          )}
        </WidgetDashboard>
      </div>

      <VencidasWidget key={clave} filtros={filtros} />
    </main>
  );
}
