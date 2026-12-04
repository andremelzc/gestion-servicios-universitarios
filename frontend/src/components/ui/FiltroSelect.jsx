import Select from './Select.jsx';

/**
 * Campo de filtro: etiqueta + `Select` con la opción "Todas" (valor vacío) y las `opciones`
 * `[{ id, nombre }]`. Con `ocultarSinOpciones` no se dibuja si el catálogo no cargó (la lista
 * sigue siendo usable sin ese filtro).
 */
export default function FiltroSelect({
  etiqueta,
  valor,
  onChange,
  opciones,
  todas = 'Todas',
  ocultarSinOpciones = true,
}) {
  if (ocultarSinOpciones && opciones.length === 0) return null;
  return (
    <label className="panel-filtros__campo">
      {etiqueta}
      <Select value={valor} onChange={(e) => onChange(e.target.value)}>
        <option value="">{todas}</option>
        {opciones.map(({ id, nombre }) => (
          <option key={id} value={id}>
            {nombre}
          </option>
        ))}
      </Select>
    </label>
  );
}
