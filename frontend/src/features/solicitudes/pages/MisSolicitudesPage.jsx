// Mis solicitudes propias (REG-18 · US-21 · CA-11; UX W-04): tabla en escritorio y tarjetas en
// móvil con `DataTable`, filtros por estado, periodo, categoría y prioridad, búsqueda con
// *debounce*, orden por fecha o estado, paginación de 20 y estado vacío de UX §9. El listado lo
// lleva `useCrud` contra `GET /solicitudes/mis-solicitudes` (api-rest §3.2); el backend responde por
// defecto ordenado por fecha descendente y con el sobre de §2.3. Todos los filtros viven en la URL
// (query params): sobreviven a F5 y se pueden compartir.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../../../components/ui/Button.jsx';
import PageHeader from '../../../components/ui/PageHeader.jsx';
import DataTable from '../../../components/ui/DataTable.jsx';
import EstadoBadge from '../../../components/ui/EstadoBadge.jsx';
import PrioridadTag from '../../../components/ui/PrioridadTag.jsx';
import { CODIGOS_ESTADO, etiquetaEstado } from '../../../components/ui/catalogos.js';
import FiltroSelect from '../../../components/ui/FiltroSelect.jsx';
import FiltrosActivos from '../../../components/ui/FiltrosActivos.jsx';
import PanelFiltros from '../../../components/ui/PanelFiltros.jsx';
import RangoFechas from '../../../components/ui/RangoFechas.jsx';
import { leerOrden, textoOrden, useParametrosUrl } from '../../../components/ui/filtrosUrl.js';
import {
  describirPeriodo,
  escribirPeriodo,
  leerPeriodo,
  parametrosDePeriodo,
} from '../../../components/ui/rangoFechas.js';
import useCrud from '../../admin/hooks/useCrud.js';
import useCatalogosBandeja from '../../gestion/hooks/useCatalogosBandeja.js';
import './MisSolicitudesPage.css';

const RUTA_MIS_SOLICITUDES = '/solicitudes/mis-solicitudes';

// Campos del API por los que se puede ordenar (lista blanca del backend): la fecha de registro y el
// estado según el orden del ciclo de vida.
const CAMPOS_ORDEN = ['fechaRegistro', 'estado.orden'];
const ESPERA_BUSQUEDA_MS = 300;
const ESTADOS = CODIGOS_ESTADO.map((codigo) => ({ id: codigo, nombre: etiquetaEstado(codigo) }));

// api-rest §1: los instantes viajan en UTC y se muestran en America/Lima. Los `LocalDateTime`
// del backend (ClockConfig usa UTC) llegan sin sufijo de zona: se completa la `Z` al interpretarlos.
const FORMATO_FECHA = new Intl.DateTimeFormat('es-PE', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'America/Lima',
});

function formatearFecha(iso) {
  if (!iso) return 'Sin fecha';
  const conZona = /(Z|[+-]\d{2}:?\d{2})$/.test(iso) ? iso : `${iso}Z`;
  return FORMATO_FECHA.format(new Date(conZona));
}

// `mostrarPrefijo: false`: la cabecera de columna (o el `dt` de la tarjeta) ya titula el dato.
const COLUMNAS = [
  {
    key: 'codigo',
    header: 'Código',
    render: (solicitud) => <Link to={`/solicitudes/${solicitud.id}`}>{solicitud.codigo}</Link>,
  },
  { key: 'titulo', header: 'Título' },
  {
    key: 'estadoCodigo',
    header: 'Estado',
    sortable: true,
    sortKey: 'estado.orden',
    etiquetasOrden: {
      asc: 'Estado: del inicio al fin del ciclo',
      desc: 'Estado: del fin al inicio',
    },
    render: (solicitud) => (
      <EstadoBadge
        estado={solicitud.estadoCodigo}
        nombre={solicitud.estadoNombre}
        colorHex={solicitud.estadoColorHex}
        mostrarPrefijo={false}
      />
    ),
  },
  {
    key: 'prioridadNivel',
    header: 'Prioridad',
    render: (solicitud) => (
      <PrioridadTag prioridad={solicitud.prioridadNivel} mostrarPrefijo={false} />
    ),
  },
  {
    key: 'fechaRegistro',
    header: 'Fecha',
    sortable: true,
    ordenInicial: 'desc',
    etiquetasOrden: { asc: 'Fecha: más antiguas primero', desc: 'Fecha: más recientes primero' },
    render: (solicitud) => formatearFecha(solicitud.fechaRegistro),
  },
];

const MENSAJE_VACIO = 'Aún no tienes solicitudes. Crea la primera para empezar.';
const MENSAJE_SIN_COINCIDENCIAS = 'No hay solicitudes con estos filtros';

const nombreDe = (lista, id) => lista.find((item) => String(item.id) === id)?.nombre ?? id;

export default function MisSolicitudesPage() {
  const [params, cambiar] = useParametrosUrl();
  const catalogos = useCatalogosBandeja({ conTecnicos: false });

  const estado = params.get('estado') ?? '';
  const q = params.get('q') ?? '';
  const idCategoria = params.get('idCategoria') ?? '';
  const idPrioridad = params.get('idPrioridad') ?? '';
  const periodo = leerPeriodo(params);
  const orden = leerOrden(params, CAMPOS_ORDEN);

  // Lo que se escribe en "Buscar" pasa a la URL (y de ahí a la consulta) al dejar de escribir.
  const [busqueda, setBusqueda] = useState(q);
  useEffect(() => {
    const aplicada = busqueda.trim();
    if (aplicada === q) return undefined;
    const temporizador = setTimeout(() => cambiar({ q: aplicada }), ESPERA_BUSQUEDA_MS);
    return () => clearTimeout(temporizador);
  }, [busqueda, q, cambiar]);

  const lista = useCrud(RUTA_MIS_SOLICITUDES, {
    filtros: {
      estado,
      q,
      idCategoria,
      idPrioridad,
      sort: textoOrden(orden),
      ...parametrosDePeriodo(periodo),
    },
  });

  const cambiarPeriodo = (nuevo) => {
    const siguiente = escribirPeriodo(new URLSearchParams(), nuevo);
    cambiar({
      periodo: siguiente.get('periodo'),
      desde: siguiente.get('desde'),
      hasta: siguiente.get('hasta'),
    });
  };
  const limpiar = () => {
    setBusqueda('');
    cambiar({
      estado: '',
      q: '',
      idCategoria: '',
      idPrioridad: '',
      periodo: '',
      desde: '',
      hasta: '',
    });
  };

  // Filtros activos (sin contar el orden), con la manera de quitar cada uno.
  const activos = [
    estado && {
      id: 'estado',
      etiqueta: `Estado: ${etiquetaEstado(estado)}`,
      onQuitar: () => cambiar({ estado: '' }),
    },
    periodo.atajo && {
      id: 'periodo',
      etiqueta: `Periodo: ${describirPeriodo(periodo)}`,
      onQuitar: () => cambiarPeriodo({ atajo: '', desde: '', hasta: '' }),
    },
    idCategoria && {
      id: 'categoria',
      etiqueta: `Categoría: ${nombreDe(catalogos.categorias, idCategoria)}`,
      onQuitar: () => cambiar({ idCategoria: '' }),
    },
    idPrioridad && {
      id: 'prioridad',
      etiqueta: `Prioridad: ${nombreDe(catalogos.prioridades, idPrioridad)}`,
      onQuitar: () => cambiar({ idPrioridad: '' }),
    },
    q && {
      id: 'q',
      etiqueta: `Búsqueda: «${q}»`,
      onQuitar: () => {
        setBusqueda('');
        cambiar({ q: '' });
      },
    },
  ].filter(Boolean);
  const hayFiltros = activos.length > 0;

  const panel = (
    <PanelFiltros activos={activos.length}>
      <RangoFechas valor={periodo} onChange={cambiarPeriodo} permitirTodas />
      <div className="panel-filtros__campos">
        <FiltroSelect
          etiqueta="Estado"
          valor={estado}
          onChange={(valor) => cambiar({ estado: valor })}
          opciones={ESTADOS}
          ocultarSinOpciones={false}
        />
        <FiltroSelect
          etiqueta="Categoría"
          valor={idCategoria}
          onChange={(valor) => cambiar({ idCategoria: valor })}
          opciones={catalogos.categorias}
        />
        <FiltroSelect
          etiqueta="Prioridad"
          valor={idPrioridad}
          onChange={(valor) => cambiar({ idPrioridad: valor })}
          opciones={catalogos.prioridades}
        />
      </div>
    </PanelFiltros>
  );

  return (
    <main className="mis-solicitudes">
      <PageHeader
        titulo="Mis solicitudes"
        descripcion="Consulta el estado de tus solicitudes de servicio."
        icono="clipboard"
        acciones={
          <Button como={Link} to="/solicitudes/nueva" icono="plus">
            Nueva solicitud
          </Button>
        }
      />

      {panel}
      <FiltrosActivos filtros={activos} onLimpiar={limpiar} />

      <DataTable
        caption="Mis solicitudes"
        columns={COLUMNAS}
        data={lista.data}
        isLoading={lista.isLoading}
        error={lista.error}
        onRetry={lista.onRetry}
        search={busqueda}
        onSearchChange={setBusqueda}
        appliedSearch={q}
        filtrosActivos={activos.some((filtro) => filtro.id !== 'q')}
        sort={orden}
        onSortChange={(siguiente) => cambiar({ sort: textoOrden(siguiente) })}
        page={lista.page}
        onPageChange={lista.onPageChange}
        emptyMessage={hayFiltros ? MENSAJE_SIN_COINCIDENCIAS : MENSAJE_VACIO}
        emptyAction={
          hayFiltros ? (
            <Button variante="secundario" onClick={limpiar}>
              Limpiar filtros
            </Button>
          ) : (
            <Button como={Link} to="/solicitudes/nueva" icono="plus">
              Crear una
            </Button>
          )
        }
      />
    </main>
  );
}
