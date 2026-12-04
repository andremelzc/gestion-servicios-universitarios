// Servicio del dashboard (API §3.4, arquitectura §4.2: `services/*.api.js` por recurso).
// Todos los endpoints aceptan `desde`/`hasta` (`yyyy-MM-dd` inclusivas en hora de Lima, ADR-015, por
// `fechaRegistro`; por defecto, últimos 30 días), `idArea` (solo lo respeta el backend para ADMIN,
// RN-16), `idCategoria`, `idPrioridad`, `estado`, `idTecnico` y `soloVencidas`. `kpis` suma
// `comparar` y `tendencia` exige `granularidad` (`dia|semana|mes`). `apiClient` no arma query
// strings: se construye aquí y se anexa a la ruta relativa.
import { apiClient } from './apiClient.js';

const PARAMETROS = [
  'desde',
  'hasta',
  'idArea',
  'idCategoria',
  'idPrioridad',
  'estado',
  'idTecnico',
  'soloVencidas',
  'comparar',
  'granularidad',
  'page',
];

/** Query string (`?desde=…&hasta=…&idArea=…`) con solo los filtros informados; `''` si no hay. */
export function construirConsulta(filtros = {}) {
  const consulta = new URLSearchParams();
  for (const nombre of PARAMETROS) {
    const valor = filtros?.[nombre];
    // Las banderas solo viajan en verdadero (`false` equivale a no enviarlas).
    if (valor !== undefined && valor !== null && valor !== '' && valor !== false) {
      consulta.set(nombre, String(valor));
    }
  }
  const texto = consulta.toString();
  return texto ? `?${texto}` : '';
}

// `opciones.signal` permite cancelar la petición (AbortController) al cambiar de filtro.
function obtener(ruta, filtros, opciones) {
  return apiClient.get(`/dashboard/${ruta}${construirConsulta(filtros)}`, opciones);
}

export const dashboardApi = {
  vencidas: (filtros, opciones) => obtener('vencidas', filtros, opciones),
  kpis: (filtros, opciones) => obtener('kpis', filtros, opciones),
  porCategoria: (filtros, opciones) => obtener('por-categoria', filtros, opciones),
  porPrioridad: (filtros, opciones) => obtener('por-prioridad', filtros, opciones),
  porEstado: (filtros, opciones) => obtener('por-estado', filtros, opciones),
  porResponsable: (filtros, opciones) => obtener('por-responsable', filtros, opciones),
  /** `[{ inicio: 'yyyy-MM-dd', valor }]` por día, semana o mes según `filtros.granularidad`. */
  tendencia: (filtros, opciones) => obtener('tendencia', filtros, opciones),
};
