import FiltroSelect from '../../../components/ui/FiltroSelect.jsx';
import FiltrosActivos from '../../../components/ui/FiltrosActivos.jsx';
import PanelFiltros from '../../../components/ui/PanelFiltros.jsx';
import RangoFechas from '../../../components/ui/RangoFechas.jsx';
import { etiquetaEstado } from '../../../components/ui/catalogos.js';
import { describirPeriodo } from '../../../components/ui/rangoFechas.js';
import { URGENCIAS } from '../hooks/useFiltrosBandeja.js';

const nombreDe = (lista, id) => lista.find((item) => String(item.id) === id)?.nombre ?? id;

const tecnicosDe = (catalogos) =>
  catalogos.tecnicos.map((t) => ({ id: t.id, nombre: `${t.nombre} ${t.apellido}` }));

/** Chips de los filtros activos `[{ id, etiqueta, onQuitar }]`; sirve también para saber si hay filtros. */
export function construirActivos(
  filtros,
  catalogos,
  { conTecnico = false, conEstado = false } = {},
) {
  const { cambiar, periodo } = filtros;
  const tecnicos = tecnicosDe(catalogos);

  return [
    conEstado &&
      filtros.estado && {
        id: 'estado',
        etiqueta: `Estado: ${etiquetaEstado(filtros.estado)}`,
        onQuitar: () => cambiar({ estado: '' }),
      },
    periodo.atajo && {
      id: 'periodo',
      etiqueta: `Periodo: ${describirPeriodo(periodo)}`,
      onQuitar: () => filtros.cambiarPeriodo({ atajo: '', desde: '', hasta: '' }),
    },
    filtros.urgencia && {
      id: 'urgencia',
      etiqueta: `Urgencia: ${nombreDe(URGENCIAS, filtros.urgencia)}`,
      onQuitar: () => cambiar({ urgencia: '' }),
    },
    filtros.idPrioridad && {
      id: 'prioridad',
      etiqueta: `Prioridad: ${nombreDe(catalogos.prioridades, filtros.idPrioridad)}`,
      onQuitar: () => cambiar({ idPrioridad: '' }),
    },
    filtros.idCategoria && {
      id: 'categoria',
      etiqueta: `Categoría: ${nombreDe(catalogos.categorias, filtros.idCategoria)}`,
      onQuitar: () => cambiar({ idCategoria: '' }),
    },
    conTecnico &&
      filtros.idTecnico && {
        id: 'tecnico',
        etiqueta: `Técnico: ${nombreDe(tecnicos, filtros.idTecnico)}`,
        onQuitar: () => cambiar({ idTecnico: '' }),
      },
    filtros.q && {
      id: 'q',
      etiqueta: `Búsqueda: «${filtros.q}»`,
      onQuitar: () => {
        filtros.setBusqueda('');
        cambiar({ q: '' });
      },
    },
  ].filter(Boolean);
}

/**
 * Filtros de las bandejas (#431): periodo (fecha de registro), urgencia ("Por vencer", "Vencidas"),
 * prioridad, categoría y, para el supervisor, técnico; más los chips de los filtros activos con
 * "Limpiar". `filtros` es lo que devuelve `useFiltrosBandeja`; `catalogos`, `useCatalogosBandeja`.
 * `conTecnico` y `conEstado` activan el selector de técnico y el chip del estado (el supervisor
 * puede llegar con un estado desde el dashboard).
 */
export default function FiltrosBandeja({
  filtros,
  catalogos,
  conTecnico = false,
  conEstado = false,
}) {
  const { cambiar, periodo } = filtros;
  const tecnicos = tecnicosDe(catalogos);
  const activos = construirActivos(filtros, catalogos, { conTecnico, conEstado });

  return (
    <>
      <PanelFiltros activos={activos.length}>
        <RangoFechas
          etiqueta="Fecha de registro"
          valor={periodo}
          onChange={filtros.cambiarPeriodo}
          permitirTodas
        />
        <div className="panel-filtros__campos">
          <FiltroSelect
            etiqueta="Urgencia"
            valor={filtros.urgencia}
            onChange={(urgencia) => cambiar({ urgencia })}
            opciones={URGENCIAS}
            ocultarSinOpciones={false}
          />
          <FiltroSelect
            etiqueta="Prioridad"
            valor={filtros.idPrioridad}
            onChange={(idPrioridad) => cambiar({ idPrioridad })}
            opciones={catalogos.prioridades}
          />
          <FiltroSelect
            etiqueta="Categoría"
            valor={filtros.idCategoria}
            onChange={(idCategoria) => cambiar({ idCategoria })}
            opciones={catalogos.categorias}
          />
          {conTecnico && (
            <FiltroSelect
              etiqueta="Técnico"
              valor={filtros.idTecnico}
              onChange={(idTecnico) => cambiar({ idTecnico })}
              opciones={tecnicos}
            />
          )}
        </div>
      </PanelFiltros>
      <FiltrosActivos filtros={activos} onLimpiar={filtros.limpiar} />
    </>
  );
}
