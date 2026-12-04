import { useId, useState } from 'react';
import {
  ATAJOS,
  PERSONALIZADO,
  SIN_PERIODO,
  describirPeriodo,
  errorDeRango,
  rangoDeAtajo,
} from './rangoFechas.js';
import './RangoFechas.css';

const TODAS = 'todas';

/**
 * Selector de periodo compartido (#428, ADR-015): atajos "Último día", "Última semana" y "Último
 * mes" (días calendario de Lima, hoy incluido) más "Personalizado" con dos fechas. Con
 * `permitirTodas` suma "Todas las fechas" (las listas arrancan sin filtro de fecha).
 *
 * Props controladas: `valor` es `{ atajo, desde, hasta }` (`atajo` vacío = sin periodo) y
 * `onChange` recibe el mismo formato. Un rango personalizado con `desde` posterior a `hasta` NO
 * se aplica: muestra el error asociado al campo y `onChange` no se llama hasta corregirlo.
 *
 * Accesible: los atajos son botones de radio nativos (flechas y Tab), las fechas tienen etiqueta,
 * el error va en `role="alert"` y "Mostrando: …" es una región `aria-live` con el rango activo.
 */
export default function RangoFechas({
  valor = SIN_PERIODO,
  onChange,
  etiqueta = 'Periodo',
  permitirTodas = false,
  className = '',
}) {
  const id = useId();
  const desdeId = `${id}-desde`;
  const hastaId = `${id}-hasta`;
  const errorId = `${id}-error`;

  // Lo escrito en las fechas puede ser inválido (no se aplica): se guarda aparte del `valor`
  // aplicado y se descarta cuando el padre entrega otro rango (patrón "estado previo").
  const [borrador, setBorrador] = useState({ desde: valor.desde, hasta: valor.hasta });
  const [origen, setOrigen] = useState({ desde: valor.desde, hasta: valor.hasta });
  if (origen.desde !== valor.desde || origen.hasta !== valor.hasta) {
    setOrigen({ desde: valor.desde, hasta: valor.hasta });
    setBorrador({ desde: valor.desde, hasta: valor.hasta });
  }

  const seleccion = valor.atajo || TODAS;
  const personalizado = seleccion === PERSONALIZADO;
  const error = personalizado ? errorDeRango(borrador) : null;

  const opciones = [
    ...(permitirTodas ? [{ id: TODAS, etiqueta: 'Todas las fechas' }] : []),
    ...ATAJOS,
    { id: PERSONALIZADO, etiqueta: 'Personalizado' },
  ];

  function elegir(opcion) {
    if (opcion === TODAS) onChange({ ...SIN_PERIODO });
    else if (opcion === PERSONALIZADO) {
      onChange({ atajo: PERSONALIZADO, desde: valor.desde, hasta: valor.hasta });
    } else onChange(rangoDeAtajo(opcion));
  }

  function cambiarFecha(campo, texto) {
    const siguiente = { ...borrador, [campo]: texto };
    setBorrador(siguiente);
    if (!errorDeRango(siguiente)) onChange({ atajo: PERSONALIZADO, ...siguiente });
  }

  return (
    <div className={`rango-fechas ${className}`.trim()}>
      <fieldset className="rango-fechas__atajos">
        <legend>{etiqueta}</legend>
        <div className="rango-fechas__opciones">
          {opciones.map((opcion) => (
            <label key={opcion.id} className="rango-fechas__opcion">
              <input
                type="radio"
                name={`${id}-atajo`}
                value={opcion.id}
                checked={seleccion === opcion.id}
                onChange={() => elegir(opcion.id)}
              />
              <span>{opcion.etiqueta}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {personalizado && (
        <div className="rango-fechas__fechas">
          <div className="rango-fechas__campo">
            <label htmlFor={desdeId}>Desde</label>
            <input
              id={desdeId}
              type="date"
              value={borrador.desde}
              max={borrador.hasta || undefined}
              onChange={(e) => cambiarFecha('desde', e.target.value)}
              aria-invalid={error ? 'true' : undefined}
              aria-describedby={error ? errorId : undefined}
            />
          </div>
          <div className="rango-fechas__campo">
            <label htmlFor={hastaId}>Hasta</label>
            <input
              id={hastaId}
              type="date"
              value={borrador.hasta}
              min={borrador.desde || undefined}
              onChange={(e) => cambiarFecha('hasta', e.target.value)}
              aria-invalid={error ? 'true' : undefined}
              aria-describedby={error ? errorId : undefined}
            />
          </div>
        </div>
      )}

      {error && (
        <p id={errorId} role="alert" className="rango-fechas__error">
          {error}
        </p>
      )}
      <p role="status" aria-live="polite" className="rango-fechas__resumen">
        Mostrando: {describirPeriodo(valor)}
      </p>
    </div>
  );
}
