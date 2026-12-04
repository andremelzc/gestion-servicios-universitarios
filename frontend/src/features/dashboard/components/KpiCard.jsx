import { useId } from 'react';
import { IconoFicha } from '../../../components/ui/Icon.jsx';
import { SIN_DATO, esNumero, formatNumero } from '../format.js';
import './KpiCard.css';

const SIN_DATOS = 'Sin datos en el periodo.';

/**
 * Variación respecto al periodo anterior (#432). Texto + flecha + signo: el color solo refuerza.
 * `mejoraAlBajar`: en pendientes, vencidas y tiempo de resolución, bajar es bueno.
 */
function Comparacion({ variacion, anterior, unidad, mejoraAlBajar }) {
  const hayVariacion = esNumero(variacion);
  const sentido = !hayVariacion || variacion === 0 ? 'igual' : variacion > 0 ? 'sube' : 'baja';
  const mejora =
    sentido === 'igual' ? 'neutra' : (sentido === 'baja') === mejoraAlBajar ? 'buena' : 'mala';
  const verbo = { sube: 'Aumentó', baja: 'Disminuyó', igual: 'Sin cambios' }[sentido];
  const antes = esNumero(anterior)
    ? `Periodo anterior: ${formatNumero(anterior)}${unidad ? ` ${unidad}` : ''}`
    : 'Sin dato del periodo anterior';
  return (
    <div className={`kpi-card__comparacion kpi-card__comparacion--${mejora}`}>
      {hayVariacion ? (
        <p className="kpi-card__variacion">
          <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" focusable="false">
            {sentido === 'sube' && <path d="M8 3l5 8H3z" fill="currentColor" />}
            {sentido === 'baja' && <path d="M8 13L3 5h10z" fill="currentColor" />}
            {sentido === 'igual' && <path d="M3 8h10" stroke="currentColor" strokeWidth="2" />}
          </svg>
          <span aria-hidden="true">
            {variacion > 0 ? '+' : ''}
            {formatNumero(variacion)} %
          </span>
          <span className="sr-only">
            {sentido === 'igual' ? verbo : `${verbo} ${formatNumero(Math.abs(variacion))} %`}
          </span>
        </p>
      ) : null}
      <p className="kpi-card__anterior">{antes}</p>
    </div>
  );
}

export default function KpiCard({
  titulo,
  valor,
  unidad,
  icono,
  tono = 'primario',
  descripcion,
  destacada = false,
  comparando = false,
  variacion,
  anterior,
  mejoraAlBajar = false,
}) {
  const tituloId = useId();
  const sinDato = !esNumero(valor);

  return (
    <div
      className={destacada && !sinDato && valor > 0 ? 'kpi-card kpi-card--alerta' : 'kpi-card'}
      role="group"
      aria-labelledby={tituloId}
    >
      <div className="kpi-card__cabecera">
        {typeof icono === 'string' ? (
          <IconoFicha nombre={icono} tono={tono} />
        ) : icono ? (
          <span aria-hidden="true">{icono}</span>
        ) : null}
        <p id={tituloId} className="kpi-card__titulo">
          {titulo}
        </p>
      </div>
      <p className="kpi-card__valor">
        {sinDato ? (
          // El marcador es el mismo en todas las tarjetas (AUD-14) y la explicación va como texto visible.
          <span aria-hidden="true">{SIN_DATO}</span>
        ) : (
          <>
            {formatNumero(valor)}
            {unidad ? <span className="kpi-card__unidad">{unidad}</span> : null}
          </>
        )}
      </p>
      {descripcion || sinDato ? (
        <p className="kpi-card__descripcion">{descripcion ?? SIN_DATOS}</p>
      ) : null}
      {comparando ? (
        <Comparacion
          variacion={variacion}
          anterior={anterior}
          unidad={unidad}
          mejoraAlBajar={mejoraAlBajar}
        />
      ) : null}
    </div>
  );
}
