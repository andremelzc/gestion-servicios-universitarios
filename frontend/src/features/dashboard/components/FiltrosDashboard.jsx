import FiltroSelect from '../../../components/ui/FiltroSelect.jsx';
import FiltrosActivos from '../../../components/ui/FiltrosActivos.jsx';
import PanelFiltros from '../../../components/ui/PanelFiltros.jsx';
import RangoFechas from '../../../components/ui/RangoFechas.jsx';
import { CODIGOS_ESTADO, etiquetaEstado } from '../../../components/ui/catalogos.js';
import { describirPeriodo } from '../../../components/ui/rangoFechas.js';
import './FiltrosDashboard.css';

const ESTADOS = CODIGOS_ESTADO.map((codigo) => ({ id: codigo, nombre: etiquetaEstado(codigo) }));
const nombreDe = (lista, id) => lista.find((item) => String(item.id) === String(id))?.nombre ?? id;

/**
 * Filtros del dashboard (#432, reemplaza al formulario con botón "Aplicar"): periodo con atajos
 * (`RangoFechas`, por defecto "Último mes"), área (solo ADMIN, RN-16), categoría, prioridad,
 * estado, responsable, "Solo vencidas" y "Comparar con el periodo anterior". Cada cambio se aplica
 * al instante; los filtros activos aparecen como chips que se quitan uno a uno, con "Limpiar".
 *
 * Presentacional: `filtros` es lo que devuelve `useFiltrosDashboard`; `catalogos`, de
 * `useCatalogosBandeja`; `areas`, la lista para ADMIN (vacía u omitida para el resto) y `errorAreas`,
 * el aviso si no pudo cargarse.
 */
export default function FiltrosDashboard({ filtros, catalogos, areas, errorAreas }) {
  const { cambiar, periodo } = filtros;
  const tecnicos = catalogos.tecnicos.map((t) => ({
    id: t.id,
    nombre: `${t.nombre} ${t.apellido}`,
  }));

  const activos = [
    !filtros.esPeriodoPorDefecto && {
      id: 'periodo',
      etiqueta: `Periodo: ${describirPeriodo(periodo)}`,
      onQuitar: () => cambiar({ periodo: '', desde: '', hasta: '' }),
    },
    filtros.idArea && {
      id: 'area',
      etiqueta: `Área: ${nombreDe(areas ?? [], filtros.idArea)}`,
      onQuitar: () => cambiar({ idArea: '' }),
    },
    filtros.idCategoria && {
      id: 'categoria',
      etiqueta: `Categoría: ${nombreDe(catalogos.categorias, filtros.idCategoria)}`,
      onQuitar: () => cambiar({ idCategoria: '' }),
    },
    filtros.idPrioridad && {
      id: 'prioridad',
      etiqueta: `Prioridad: ${nombreDe(catalogos.prioridades, filtros.idPrioridad)}`,
      onQuitar: () => cambiar({ idPrioridad: '' }),
    },
    filtros.estado && {
      id: 'estado',
      etiqueta: `Estado: ${etiquetaEstado(filtros.estado)}`,
      onQuitar: () => cambiar({ estado: '' }),
    },
    filtros.idTecnico && {
      id: 'tecnico',
      etiqueta: `Responsable: ${nombreDe(tecnicos, filtros.idTecnico)}`,
      onQuitar: () => cambiar({ idTecnico: '' }),
    },
    filtros.soloVencidas && {
      id: 'vencidas',
      etiqueta: 'Solo vencidas',
      onQuitar: () => cambiar({ soloVencidas: '' }),
    },
  ].filter(Boolean);

  return (
    <div className="filtros-dashboard" role="search" aria-label="Filtros del dashboard">
      <PanelFiltros activos={activos.length}>
        <RangoFechas valor={periodo} onChange={filtros.cambiarPeriodo} />
        <div className="panel-filtros__campos">
          {areas?.length > 0 && (
            <FiltroSelect
              etiqueta="Área"
              valor={filtros.idArea}
              onChange={(idArea) => cambiar({ idArea })}
              opciones={areas}
              todas="Todas las áreas"
            />
          )}
          <FiltroSelect
            etiqueta="Categoría"
            valor={filtros.idCategoria}
            onChange={(idCategoria) => cambiar({ idCategoria })}
            opciones={catalogos.categorias}
          />
          <FiltroSelect
            etiqueta="Prioridad"
            valor={filtros.idPrioridad}
            onChange={(idPrioridad) => cambiar({ idPrioridad })}
            opciones={catalogos.prioridades}
          />
          <FiltroSelect
            etiqueta="Estado"
            valor={filtros.estado}
            onChange={(estado) => cambiar({ estado })}
            opciones={ESTADOS}
            ocultarSinOpciones={false}
          />
          <FiltroSelect
            etiqueta="Responsable"
            valor={filtros.idTecnico}
            onChange={(idTecnico) => cambiar({ idTecnico })}
            opciones={tecnicos}
          />
        </div>
        <div className="filtros-dashboard__opciones">
          <label className="panel-filtros__campo panel-filtros__campo--check">
            <input
              type="checkbox"
              checked={filtros.soloVencidas}
              onChange={(e) => cambiar({ soloVencidas: e.target.checked })}
            />
            Solo vencidas
          </label>
          <label className="panel-filtros__campo panel-filtros__campo--check">
            <input
              type="checkbox"
              checked={filtros.comparar}
              onChange={(e) => cambiar({ comparar: e.target.checked })}
            />
            Comparar con el periodo anterior
          </label>
        </div>
        {errorAreas ? (
          <p role="alert" className="filtros-dashboard__error">
            {errorAreas}
          </p>
        ) : null}
      </PanelFiltros>
      <FiltrosActivos filtros={activos} onLimpiar={filtros.limpiar} />
    </div>
  );
}
