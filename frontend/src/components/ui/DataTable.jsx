import { useEffect } from 'react';
import './DataTable.css';
import { IconoFicha } from './Icon.jsx';
import Select from './Select.jsx';
import useMediaQuery from './useMediaQuery.js';

/**
 * Tabla reutilizable para las pantallas de administración: tabla a partir de 768 px y tarjetas
 * por debajo (mobile-first). Es solo de presentación: no consulta la API; los datos y los
 * callbacks llegan por props (los aporta `useCrud` o la pantalla).
 *
 * Los nombres de las props coinciden con lo que devuelve `useCrud` (features/admin/hooks), que
 * lleva el estado de página, búsqueda (con *debounce*) e inactivas; se pasan tal cual:
 *
 *   const crud = useCrud('/categorias', { filtros: { idArea } });
 *   <DataTable
 *     caption="Categorías" columns={columnas} data={crud.data}
 *     isLoading={crud.isLoading} error={crud.error} onRetry={crud.onRetry}
 *     search={crud.search} onSearchChange={crud.onSearchChange} appliedSearch={crud.appliedSearch}
 *     includeInactive={crud.includeInactive}
 *     onIncludeInactiveChange={crud.onIncludeInactiveChange}
 *     page={crud.page} onPageChange={crud.onPageChange}
 *   />
 *
 * Props
 * - caption (obligatoria): nombre accesible de la tabla (`<caption>`) y de la lista de tarjetas.
 *   Si llega vacía se avisa por consola en desarrollo.
 * - columns: [{ key, header, render?(fila), tipo?: 'activo' }]. `tipo: 'activo'` dibuja
 *   Activa/Inactiva con icono y texto (el color nunca es el único indicador).
 * - data: filas de la página actual. rowKey: campo único de la fila (por defecto 'id').
 * - renderActions(fila): slot de acciones por fila; actionsHeader: su cabecera ('Acciones').
 * - etiquetasActivo: { activo, inactivo }, por defecto Activa/Inactiva (Usuarios puede pasar
 *   Activo/Inactivo).
 * - isLoading: muestra un esqueleto (tiene prioridad sobre el error y los datos).
 * - error: error ya normalizado por `apiClient` (RFC 7807, ADR-012): { status, detail, errores,
 *   traceId }. La tabla NO lee `error.message`. El texto se elige por `status` con el microcopy
 *   de UX §9:
 *     0 o `sinConexion: true` -> "Sin conexión…" (los errores de red no tienen respuesta HTTP;
 *                                 UX §9 no fija cómo se marca, se aceptan ambas formas)
 *     403 / 404 / 429          -> mensaje propio de §9
 *     >= 500                   -> "Ocurrió un error inesperado…" con el `traceId` si existe
 *     401                      -> mensaje genérico (la sesión expirada la gestiona apiClient)
 *     otro con `detail`        -> el `detail` del servidor (solo si §9 no define texto)
 *     cualquier otro           -> mensaje genérico
 *   Con error se muestra el aviso en lugar de los datos, con el botón "Reintentar" (onRetry).
 * - emptyMessage / emptyAction: texto y llamada a la acción del estado vacío (UX §2.5).
 * - search / onSearchChange(valor): caja "Buscar". Solo emite cada cambio; el *debounce* es de
 *   `useCrud`. appliedSearch (opcional): la búsqueda ya aplicada; solo con ella el vacío cita el
 *   texto («Sin resultados para «x»…»), nunca el valor que se está escribiendo.
 * - includeInactive / onIncludeInactiveChange(bool): casilla "Mostrar inactivas".
 * - filters: nodo con filtros propios de la pantalla (p. ej. área o rol), en la misma barra.
 * - page: sobre paginado de la API { page (base 0), size, totalElements, totalPages }, tal cual
 *   lo entrega `useCrud`; onPageChange(n) recibe el índice base 0. Con una sola página no se
 *   muestra. Durante la carga la navegación sigue montada (botones deshabilitados) para no
 *   perder el foco; el texto "Página X de Y" está en una única región `aria-live`.
 * Los controles de la barra se pintan solo si llega su callback.
 *
 * Orden por columna (#429, #431): una columna con `sortable: true` (y `sortKey`, el campo del API;
 * por defecto su `key`) se ordena desde su cabecera, con `aria-sort`; `ordenInicial` ('asc' por
 * defecto) es la primera dirección al pulsar y `etiquetasOrden: { asc, desc }` redacta las opciones
 * del selector móvil. Es controlado: `sort` es `{ campo, direccion }` o `null` y `onSortChange` recibe
 * el siguiente orden (sin orden → ascendente/inicial → inverso → sin orden). En tarjetas, que no
 * tienen cabeceras, la barra ofrece un selector "Ordenar por".
 * - filtrosActivos: hay filtros aplicados (sin contar la búsqueda); si la lista queda vacía se
 *   muestra `emptyMessage` (redactado para ese caso) y `emptyAction` ("Limpiar filtros").
 *
 * Al cruzar 768 px cambia de vista y esta se vuelve a montar: el estado interno de lo que haya
 * en las celdas (p. ej. un campo a medio editar) no se conserva. Las celdas deben ser de solo
 * lectura; la edición va en un modal.
 */

const ERROR_INESPERADO = 'Ocurrió un error inesperado.';

const MENSAJES_ESTADO = {
  403: 'No tienes permiso para realizar esta acción.',
  404: 'No encontramos esa solicitud. Es posible que no exista o no tengas acceso.',
  429: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
};

const SIN_CONEXION = 'Sin conexión. Revisa tu internet e inténtalo de nuevo.';

function textoDeError({ status, detail, traceId, sinConexion } = {}) {
  if (sinConexion || status === 0) return SIN_CONEXION;
  if (MENSAJES_ESTADO[status]) return MENSAJES_ESTADO[status];
  const inesperado = traceId
    ? `${ERROR_INESPERADO} Si persiste, informa este código de soporte: ${traceId}.`
    : ERROR_INESPERADO;
  if (status >= 500 || status === 401) return inesperado;
  return detail || inesperado;
}

// El texto vacío no cita `search` (valor en vivo, aún sin aplicar): solo la búsqueda ya aplicada.
function textoSinResultados(appliedSearch) {
  return appliedSearch
    ? `Sin resultados para «${appliedSearch}». Prueba con otra búsqueda.`
    : 'Sin resultados. Prueba con otra búsqueda.';
}

function EstadoActivo({ activo, etiquetas }) {
  return (
    <span className={`data-table__estado data-table__estado--${activo ? 'activa' : 'inactiva'}`}>
      <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" focusable="false">
        {activo ? (
          <path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2" />
        ) : (
          <path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="2" />
        )}
      </svg>
      <span>{activo ? etiquetas.activo : etiquetas.inactivo}</span>
    </span>
  );
}

function celda(columna, fila, etiquetas) {
  if (columna.render) return columna.render(fila);
  if (columna.tipo === 'activo') {
    return <EstadoActivo activo={Boolean(fila[columna.key])} etiquetas={etiquetas} />;
  }
  return fila[columna.key];
}

const clave = (columna) => columna.sortKey ?? columna.key;

function siguienteOrden(columna, sort) {
  const inicial = columna.ordenInicial ?? 'asc';
  const inversa = inicial === 'asc' ? 'desc' : 'asc';
  if (sort?.campo !== clave(columna)) return { campo: clave(columna), direccion: inicial };
  return sort.direccion === inicial ? { campo: clave(columna), direccion: inversa } : null;
}

const ARIA_SORT = { asc: 'ascending', desc: 'descending' };

function Cabecera({ columna, sort, onSortChange }) {
  if (!columna.sortable || !onSortChange) return <th scope="col">{columna.header}</th>;
  const activa = sort?.campo === clave(columna);
  return (
    <th scope="col" aria-sort={activa ? ARIA_SORT[sort.direccion] : 'none'}>
      <button
        type="button"
        className="data-table__orden"
        onClick={() => onSortChange(siguienteOrden(columna, sort))}
      >
        {columna.header}
        <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" focusable="false">
          {activa && sort.direccion === 'asc' && <path d="M8 3l5 7H3z" fill="currentColor" />}
          {activa && sort.direccion === 'desc' && <path d="M8 13L3 6h10z" fill="currentColor" />}
          {!activa && <path d="M8 2l4 5H4zM8 14l-4-5h8z" fill="currentColor" fillOpacity="0.45" />}
        </svg>
      </button>
    </th>
  );
}

function Tabla({
  caption,
  columns,
  data,
  rowKey,
  renderActions,
  actionsHeader,
  etiquetas,
  sort,
  onSortChange,
}) {
  return (
    <div className="data-table__scroll" role="region" aria-label={caption} tabIndex={0}>
      <table className="data-table__tabla">
        <caption className="data-table__sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <Cabecera key={c.key} columna={c} sort={sort} onSortChange={onSortChange} />
            ))}
            {renderActions && <th scope="col">{actionsHeader}</th>}
          </tr>
        </thead>
        <tbody>
          {data.map((fila) => (
            <tr key={fila[rowKey]}>
              {columns.map((c) => (
                <td key={c.key} className={`data-table__celda--${c.key}`}>
                  {celda(c, fila, etiquetas)}
                </td>
              ))}
              {renderActions && (
                <td className="data-table__celda--acciones">
                  <div className="data-table__acciones">{renderActions(fila)}</div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Tarjetas({ caption, columns, data, rowKey, renderActions, etiquetas }) {
  return (
    // `role="list"` explícito: con `list-style: none` Safari/VoiceOver pierde la semántica de lista.
    <ul className="data-table__tarjetas" role="list" aria-label={caption}>
      {data.map((fila) => (
        <li key={fila[rowKey]} className="data-table__tarjeta">
          <dl>
            {columns.map((c) => (
              <div key={c.key} className="data-table__dato">
                <dt>{c.header}</dt>
                <dd>{celda(c, fila, etiquetas)}</dd>
              </div>
            ))}
          </dl>
          {renderActions && <div className="data-table__acciones">{renderActions(fila)}</div>}
        </li>
      ))}
    </ul>
  );
}

// Selector de orden para la vista de tarjetas (sin cabeceras donde pulsar).
function SelectorOrden({ columns, sort, onSortChange }) {
  const opciones = columns
    .filter((c) => c.sortable)
    .flatMap((c) => {
      const inicial = c.ordenInicial ?? 'asc';
      const textos = {
        asc: c.etiquetasOrden?.asc ?? `${c.header} (ascendente)`,
        desc: c.etiquetasOrden?.desc ?? `${c.header} (descendente)`,
      };
      return [inicial, inicial === 'asc' ? 'desc' : 'asc'].map((direccion) => ({
        valor: `${clave(c)},${direccion}`,
        texto: textos[direccion],
      }));
    });
  return (
    <label className="data-table__campo">
      Ordenar por
      <Select
        className="data-table__control"
        value={sort ? `${sort.campo},${sort.direccion}` : ''}
        onChange={(e) => {
          const [campo, direccion] = e.target.value.split(',');
          onSortChange(campo ? { campo, direccion } : null);
        }}
      >
        <option value="">Predeterminado</option>
        {opciones.map(({ valor, texto }) => (
          <option key={valor} value={valor}>
            {texto}
          </option>
        ))}
      </Select>
    </label>
  );
}

function Barra({
  search,
  onSearchChange,
  includeInactive,
  onIncludeInactiveChange,
  filters,
  ordenar,
}) {
  if (!onSearchChange && !onIncludeInactiveChange && !filters && !ordenar) return null;
  return (
    <div className="data-table__barra">
      {onSearchChange && (
        <label className="data-table__campo">
          Buscar
          <input
            type="search"
            className="data-table__control"
            placeholder="Escribe para buscar"
            value={search ?? ''}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </label>
      )}
      {filters}
      {ordenar}
      {onIncludeInactiveChange && (
        <label className="data-table__campo data-table__campo--check">
          <input
            type="checkbox"
            checked={Boolean(includeInactive)}
            onChange={(e) => onIncludeInactiveChange(e.target.checked)}
          />
          Mostrar inactivas
        </label>
      )}
    </div>
  );
}

// `page` es el índice base 0 del sobre paginado de la API; a la persona se le muestra base 1.
// La navegación no se desmonta al cargar: así el foco no cae al <body> y la región `aria-live`
// (única y persistente) anuncia el cambio de página.
function Paginacion({ page, totalElements, totalPages, onPageChange, isLoading }) {
  if (!onPageChange || !totalPages || totalPages <= 1) return null;
  const bloqueado = (deshabilitado) => ({
    disabled: deshabilitado || isLoading,
    'aria-disabled': deshabilitado || isLoading,
  });
  return (
    <nav aria-label="Paginación" className="data-table__paginacion">
      <button
        type="button"
        className="data-table__boton"
        {...bloqueado(page <= 0)}
        onClick={() => onPageChange(page - 1)}
      >
        Anterior
      </button>
      <p role="status" aria-live="polite">
        Página {page + 1} de {totalPages}
      </p>
      <p>{totalElements === 1 ? '1 registro' : `${totalElements} registros`}</p>
      <button
        type="button"
        className="data-table__boton"
        {...bloqueado(page >= totalPages - 1)}
        onClick={() => onPageChange(page + 1)}
      >
        Siguiente
      </button>
    </nav>
  );
}

const ETIQUETAS_ACTIVO = { activo: 'Activa', inactivo: 'Inactiva' };

export default function DataTable({
  caption,
  columns,
  data,
  rowKey = 'id',
  renderActions,
  actionsHeader = 'Acciones',
  etiquetasActivo = ETIQUETAS_ACTIVO,
  isLoading = false,
  error = null,
  onRetry,
  emptyMessage = 'No hay registros para mostrar.',
  emptyAction,
  search,
  onSearchChange,
  appliedSearch,
  includeInactive,
  onIncludeInactiveChange,
  filters,
  filtrosActivos = false,
  sort = null,
  onSortChange,
  page,
  onPageChange,
}) {
  const esEscritorio = useMediaQuery('(min-width: 768px)');
  const Vista = esEscritorio ? Tabla : Tarjetas;

  useEffect(() => {
    if (!caption && import.meta.env.DEV) {
      console.warn('DataTable: `caption` es obligatorio (nombre accesible de la tabla).');
    }
  }, [caption]);

  let contenido;
  if (isLoading) {
    contenido = (
      <div role="status" aria-label="Cargando…" aria-busy="true" className="data-table__esqueleto">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="data-table__esqueleto-fila" />
        ))}
      </div>
    );
  } else if (error) {
    contenido = (
      <div role="alert" className="data-table__mensaje data-table__mensaje--error">
        <IconoFicha nombre="alert" tono="peligro" />
        <p>{textoDeError(error)}</p>
        {onRetry && (
          <button type="button" className="data-table__boton" onClick={onRetry}>
            Reintentar
          </button>
        )}
      </div>
    );
  } else if (data.length === 0) {
    const conBusqueda = Boolean(search) && !filtrosActivos;
    contenido = (
      <div className="data-table__mensaje">
        <IconoFicha nombre={search || filtrosActivos ? 'search' : 'inbox'} tono="neutro" />
        <p role="status">{conBusqueda ? textoSinResultados(appliedSearch) : emptyMessage}</p>
        {emptyAction}
      </div>
    );
  } else {
    contenido = (
      <Vista
        caption={caption}
        columns={columns}
        data={data}
        rowKey={rowKey}
        renderActions={renderActions}
        actionsHeader={actionsHeader}
        etiquetas={etiquetasActivo}
        sort={sort}
        onSortChange={onSortChange}
      />
    );
  }

  const hayOrden = onSortChange && columns.some((c) => c.sortable);
  const ordenar =
    hayOrden && !esEscritorio ? (
      <SelectorOrden columns={columns} sort={sort} onSortChange={onSortChange} />
    ) : null;

  return (
    <section className="data-table">
      <Barra
        search={search}
        onSearchChange={onSearchChange}
        includeInactive={includeInactive}
        onIncludeInactiveChange={onIncludeInactiveChange}
        filters={filters}
        ordenar={ordenar}
      />
      {contenido}
      {page && <Paginacion {...page} onPageChange={onPageChange} isLoading={isLoading} />}
    </section>
  );
}
