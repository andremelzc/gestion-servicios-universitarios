import { escribirPeriodo } from '../../components/ui/rangoFechas.js';

/**
 * Ruta de la bandeja con un estado y los mismos filtros del dashboard ya aplicados (#432): el
 * periodo (atajo o fechas), categoría, prioridad, responsable y "solo vencidas" (que en la bandeja
 * es la urgencia "Vencidas"). El área no existe en la bandeja: el backend ya acota por rol.
 */
export function urlBandeja(estado, filtros) {
  const params = new URLSearchParams({ pestana: 'todas', estado });
  escribirPeriodo(params, filtros.periodo);
  if (filtros.idCategoria) params.set('idCategoria', filtros.idCategoria);
  if (filtros.idPrioridad) params.set('idPrioridad', filtros.idPrioridad);
  if (filtros.idTecnico) params.set('idTecnico', filtros.idTecnico);
  if (filtros.soloVencidas) params.set('urgencia', 'vencidas');
  return `/bandeja?${params}`;
}
