import { useId, useState } from 'react';
import './PanelFiltros.css';

/**
 * Contenedor de los controles de filtro (#435). En pantallas angostas (< 768 px) se pliega tras el
 * botón "Filtros" (con `aria-expanded`, y la cuenta de filtros activos para quien no ve el panel);
 * desde 768 px está siempre desplegado y el botón se oculta (solo CSS: no depende de JS).
 */
export default function PanelFiltros({ activos = 0, titulo = 'Filtros', children }) {
  const panelId = useId();
  const [abierto, setAbierto] = useState(false);
  return (
    <section className="panel-filtros" aria-label={titulo}>
      <button
        type="button"
        className="panel-filtros__boton"
        aria-expanded={abierto}
        aria-controls={panelId}
        onClick={() => setAbierto((a) => !a)}
      >
        {titulo}
        {activos > 0 ? ` (${activos} ${activos === 1 ? 'activo' : 'activos'})` : ''}
      </button>
      <div
        id={panelId}
        className={
          abierto ? 'panel-filtros__cuerpo' : 'panel-filtros__cuerpo panel-filtros__cuerpo--plegado'
        }
      >
        {children}
      </div>
    </section>
  );
}
