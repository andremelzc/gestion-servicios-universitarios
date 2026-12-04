import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../../../components/ui/Button.jsx';
import PageHeader from '../../../components/ui/PageHeader.jsx';
import DataTable from '../../../components/ui/DataTable.jsx';
import EstadoBadge from '../../../components/ui/EstadoBadge.jsx';
import PrioridadTag from '../../../components/ui/PrioridadTag.jsx';
import { asignar, evaluar } from '../../../services/solicitudes.api.js';
import { CODIGOS_ESTADO } from '../../../components/ui/catalogos.js';
import FiltrosBandeja, { construirActivos } from '../components/FiltrosBandeja.jsx';
import ModalAsignacion from '../components/ModalAsignacion.jsx';
import PestanasEstado from '../components/PestanasEstado.jsx';
import RegionAviso from '../components/RegionAviso.jsx';
import SlaIndicador from '../components/SlaIndicador.jsx';
import useAhora from '../hooks/useAhora.js';
import useAviso from '../hooks/useAviso.js';
import useBandeja from '../hooks/useBandeja.js';
import useCatalogosBandeja from '../hooks/useCatalogosBandeja.js';
import useFiltrosBandeja from '../hooks/useFiltrosBandeja.js';
import './BandejaSupervisorPage.css';

const PESTANAS = [
  { id: 'porAsignar', nombre: 'Por asignar', estados: ['REGISTRADA', 'EN_EVALUACION'] },
  { id: 'enCurso', nombre: 'En curso', estados: ['ASIGNADA', 'EN_ATENCION'] },
  { id: 'resueltas', nombre: 'Resueltas', estados: ['RESUELTA'] },
  { id: 'todas', nombre: 'Todas', estados: [] },
];
// Transiciones ASIGNAR (REGISTRADA, EN_EVALUACION) y REASIGNAR (ASIGNADA, EN_ATENCION) del backend.
const ESTADOS_ASIGNABLES = ['REGISTRADA', 'EN_EVALUACION', 'ASIGNADA', 'EN_ATENCION'];
const ESTADOS_REASIGNABLES = ['ASIGNADA', 'EN_ATENCION'];
/**
 * Bandeja del supervisor (US-08 · UX W-06): pestañas por estado, filtros, búsqueda, paginación
 * y asignación con `ModalAsignacion`. Contenedor: consulta y escribe en el API; el dibujo es de
 * `DataTable` y del modal.
 *
 * La prioridad solo se puede cambiar en REGISTRADA: `PUT …/evaluar` solo admite esa transición
 * (Transicion.EVALUAR), así que en las demás filas el modal no ofrece el selector. `/evaluar` aún
 * no tiene endpoint en el backend (solo existe en MSW).
 */
export default function BandejaSupervisorPage() {
  const filtros = useFiltrosBandeja();
  const [asignando, setAsignando] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [errorAsignacion, setErrorAsignacion] = useState(null);
  const aviso = useAviso();
  // Prioridad ya evaluada por solicitud: si `asignar` falla, el reintento no repite `evaluar`.
  const evaluadas = useRef(new Map());
  const tituloRef = useRef(null);
  const pendienteFoco = useRef(false);
  const catalogos = useCatalogosBandeja();

  // Desde el dashboard se llega con un `estado` (y la vista "Todas"): ese estado manda sobre la pestaña.
  const estado = CODIGOS_ESTADO.includes(filtros.estado) ? filtros.estado : '';
  const pestanaId = estado
    ? 'todas'
    : PESTANAS.some((p) => p.id === filtros.pestana)
      ? filtros.pestana
      : 'porAsignar';
  const pestana = PESTANAS.find((p) => p.id === pestanaId);
  const { data, page, isLoading, isRefreshing, error, refetch } = useBandeja({
    ...filtros.consulta,
    estados: estado ? [estado] : pestana.estados,
    page: filtros.pagina,
  });
  const ahora = useAhora();

  // Si la página actual quedó vacía (p. ej. se asignó su última fila), se retrocede a la anterior
  // en vez de mostrar "sin resultados" con solicitudes en las páginas previas.
  if (!isLoading && !error && data.length === 0 && filtros.pagina > 0) {
    filtros.setPagina(Math.min(filtros.pagina - 1, Math.max((page?.totalPages ?? 1) - 1, 0)));
  }

  // Tras una acción exitosa la fila suele desaparecer: al terminar el refetch el foco pasa al
  // título para no quedar en un botón que ya no existe.
  useEffect(() => {
    if (!isRefreshing && pendienteFoco.current) {
      pendienteFoco.current = false;
      tituloRef.current?.focus();
    }
  }, [isRefreshing]);

  function cerrarAsignacion() {
    evaluadas.current.clear();
    setAsignando(null);
  }

  async function enviarAsignacion({ idPrioridad, ...datosAsignacion }) {
    const { id, codigo } = asignando;
    setEnviando(true);
    setErrorAsignacion(null);
    aviso.limpiar();
    try {
      if (idPrioridad && evaluadas.current.get(id) !== idPrioridad) {
        await evaluar(id, { idPrioridad });
        evaluadas.current.set(id, idPrioridad);
      }
      await asignar(id, datosAsignacion);
      const tecnico = catalogos.tecnicos.find((t) => t.id === datosAsignacion.idTecnico);
      const nombre = tecnico ? `${tecnico.nombre} ${tecnico.apellido}` : 'el técnico elegido';
      aviso.anunciar(`${codigo} asignada a ${nombre}.`);
      pendienteFoco.current = true;
      cerrarAsignacion();
      refetch();
    } catch (falla) {
      setErrorAsignacion(falla);
      // `evaluar` ya cambió la solicitud (REGISTRADA → EN_EVALUACION): la lista debe reflejarlo.
      if (evaluadas.current.has(id)) refetch();
    } finally {
      setEnviando(false);
    }
  }

  const columnas = [
    {
      key: 'codigo',
      header: 'Código',
      render: (s) => <Link to={`/solicitudes/${s.id}`}>{s.codigo}</Link>,
    },
    { key: 'titulo', header: 'Título' },
    {
      key: 'prioridadNivel',
      header: 'Prioridad',
      render: (s) => <PrioridadTag prioridad={s.prioridadNivel} mostrarPrefijo={false} />,
    },
    {
      key: 'estadoCodigo',
      header: 'Estado',
      render: (s) => (
        <EstadoBadge
          estado={s.estadoCodigo}
          nombre={s.estadoNombre}
          colorHex={s.estadoColorHex}
          mostrarPrefijo={false}
        />
      ),
    },
    {
      key: 'fechaLimiteSla',
      header: 'SLA',
      sortable: true,
      etiquetasOrden: {
        asc: 'Vencimiento: más próximos primero',
        desc: 'Vencimiento: más lejanos primero',
      },
      render: (s) => (
        <SlaIndicador
          fechaLimiteSla={s.fechaLimiteSla}
          vencida={s.vencida}
          porVencer={s.porVencer}
          estadoCodigo={s.estadoCodigo}
          ahora={ahora}
          mostrarPrefijo={false}
        />
      ),
    },
    {
      key: 'tecnicoNombreCompleto',
      header: 'Técnico',
      render: (s) => s.tecnicoNombreCompleto ?? 'Sin asignar',
    },
  ];

  const hayFiltrosSinBusqueda = construirActivos(filtros, catalogos, {
    conTecnico: true,
    conEstado: true,
  }).some((f) => f.id !== 'q');

  return (
    // AppShell no aporta `<main>`: cada página declara su landmark principal.
    <main className="bandeja-supervisor" aria-labelledby="bandeja-supervisor-titulo">
      <PageHeader
        titulo="Bandeja de solicitudes"
        descripcion="Evalúa, asigna y da seguimiento a las solicitudes de tu área."
        icono="inbox"
        tituloProps={{ id: 'bandeja-supervisor-titulo', ref: tituloRef, tabIndex: -1 }}
      />
      <RegionAviso mensaje={aviso.mensaje} />

      <PestanasEstado
        pestanas={PESTANAS}
        activa={pestanaId}
        onChange={(id) => filtros.cambiar({ pestana: id, estado: '' })}
        etiqueta="Estado"
      >
        <FiltrosBandeja filtros={filtros} catalogos={catalogos} conTecnico conEstado />
        <DataTable
          caption="Solicitudes"
          columns={columnas}
          data={data}
          isLoading={isLoading}
          error={error}
          onRetry={refetch}
          emptyMessage={
            hayFiltrosSinBusqueda
              ? 'No hay solicitudes con estos filtros'
              : 'No hay solicitudes en esta vista.'
          }
          emptyAction={
            hayFiltrosSinBusqueda ? (
              <Button variante="secundario" onClick={filtros.limpiar}>
                Limpiar filtros
              </Button>
            ) : null
          }
          filtrosActivos={hayFiltrosSinBusqueda}
          sort={filtros.orden}
          onSortChange={filtros.cambiarOrden}
          search={filtros.busqueda}
          onSearchChange={filtros.setBusqueda}
          appliedSearch={filtros.q}
          page={page}
          onPageChange={filtros.setPagina}
          renderActions={(s) => {
            if (!ESTADOS_ASIGNABLES.includes(s.estadoCodigo)) return null;
            const verbo = ESTADOS_REASIGNABLES.includes(s.estadoCodigo) ? 'Reasignar' : 'Asignar';
            return (
              <button
                type="button"
                aria-label={`${verbo} ${s.codigo}`}
                onClick={() => {
                  aviso.limpiar();
                  setErrorAsignacion(null);
                  setAsignando({ ...s, prioridad: s.prioridadNivel });
                }}
              >
                {verbo}
              </button>
            );
          }}
        />
      </PestanasEstado>

      <ModalAsignacion
        isOpen={asignando !== null}
        solicitud={asignando}
        tecnicos={catalogos.tecnicos}
        prioridades={asignando?.estadoCodigo === 'REGISTRADA' ? catalogos.prioridades : []}
        onClose={cerrarAsignacion}
        onSubmit={enviarAsignacion}
        isSubmitting={enviando}
        error={errorAsignacion}
      />
    </main>
  );
}
