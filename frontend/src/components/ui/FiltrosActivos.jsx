import './FiltrosActivos.css';

/**
 * Filtros activos como chips que se quitan uno a uno, más un botón para limpiarlos todos.
 * `filtros`: `[{ id, etiqueta, onQuitar }]` (`etiqueta` ya redactada: "Categoría: Redes").
 * No dibuja nada si no hay filtros activos.
 */
export default function FiltrosActivos({ filtros, onLimpiar, etiqueta = 'Filtros activos' }) {
  if (!filtros || filtros.length === 0) return null;
  return (
    <section className="filtros-activos" aria-label={etiqueta}>
      <ul className="filtros-activos__lista">
        {filtros.map((filtro) => (
          <li key={filtro.id}>
            <button
              type="button"
              className="filtros-activos__chip"
              aria-label={`Quitar filtro ${filtro.etiqueta}`}
              onClick={filtro.onQuitar}
            >
              <span>{filtro.etiqueta}</span>
              <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" focusable="false">
                <path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="2" />
              </svg>
            </button>
          </li>
        ))}
      </ul>
      {onLimpiar && (
        <button
          type="button"
          className="filtros-activos__limpiar"
          aria-label="Limpiar todos los filtros"
          onClick={onLimpiar}
        >
          Limpiar
        </button>
      )}
    </section>
  );
}
