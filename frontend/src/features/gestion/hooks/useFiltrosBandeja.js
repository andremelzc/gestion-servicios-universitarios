import { useCallback, useEffect, useState } from 'react';
import { leerOrden, textoOrden, useParametrosUrl } from '../../../components/ui/filtrosUrl.js';
import {
  escribirPeriodo,
  leerPeriodo,
  parametrosDePeriodo,
} from '../../../components/ui/rangoFechas.js';

// Campos por los que se puede ordenar la bandeja (lista blanca del backend): el vencimiento del SLA.
export const CAMPOS_ORDEN_BANDEJA = ['fechaLimiteSla'];
export const URGENCIAS = [
  { id: 'porVencer', nombre: 'Por vencer' },
  { id: 'vencidas', nombre: 'Vencidas' },
];
const ESPERA_BUSQUEDA_MS = 300;
const FILTROS_VACIOS = {
  estado: '',
  idPrioridad: '',
  idCategoria: '',
  idTecnico: '',
  urgencia: '',
  q: '',
  periodo: '',
  desde: '',
  hasta: '',
};

/**
 * Filtros de las bandejas de supervisor y técnico (#431), todos en la URL (query params, así
 * sobreviven a F5 y se comparten): periodo (`periodo`, `desde`, `hasta`: fecha de registro),
 * prioridad, categoría, técnico, urgencia (`porVencer` | `vencidas`), búsqueda, `estado` y `sort`.
 * La página no va en la URL: cualquier cambio de filtro la reinicia.
 *
 * Devuelve los valores, `cambiar(parcial)` (un valor vacío quita el parámetro), `limpiar()`,
 * el periodo y su cambio, el orden (`orden`, `cambiarOrden`), la búsqueda en vivo y `consulta`,
 * los parámetros de filtro ya listos para `useBandeja` (sin `estados` ni `page`).
 */
export default function useFiltrosBandeja() {
  const [params, cambiarUrl] = useParametrosUrl();
  const [pagina, setPagina] = useState(0);

  const valor = (clave) => params.get(clave) ?? '';
  const q = valor('q');
  const urgencia = URGENCIAS.some((u) => u.id === valor('urgencia')) ? valor('urgencia') : '';
  const periodo = leerPeriodo(params);
  const orden = leerOrden(params, CAMPOS_ORDEN_BANDEJA);

  const cambiar = useCallback(
    (parcial) => {
      setPagina(0);
      cambiarUrl(parcial);
    },
    [cambiarUrl],
  );

  // Lo escrito en "Buscar" pasa a la URL al dejar de escribir, para no consultar en cada tecla.
  const [busqueda, setBusqueda] = useState(q);
  useEffect(() => {
    const aplicada = busqueda.trim();
    if (aplicada === q) return undefined;
    const temporizador = setTimeout(() => cambiar({ q: aplicada }), ESPERA_BUSQUEDA_MS);
    return () => clearTimeout(temporizador);
  }, [busqueda, q, cambiar]);

  const cambiarPeriodo = (nuevo) => {
    const siguiente = escribirPeriodo(new URLSearchParams(), nuevo);
    cambiar({
      periodo: siguiente.get('periodo'),
      desde: siguiente.get('desde'),
      hasta: siguiente.get('hasta'),
    });
  };

  // Quita todos los filtros; `pestana` (la vista) se conserva.
  const limpiar = () => {
    setBusqueda('');
    cambiar(FILTROS_VACIOS);
  };

  const idPrioridad = valor('idPrioridad');
  const idCategoria = valor('idCategoria');
  const idTecnico = valor('idTecnico');

  return {
    pestana: valor('pestana'),
    estado: valor('estado'),
    idPrioridad,
    idCategoria,
    idTecnico,
    urgencia,
    q,
    periodo,
    orden,
    busqueda,
    setBusqueda,
    pagina,
    setPagina,
    cambiar,
    cambiarPeriodo,
    cambiarOrden: (siguiente) => cambiar({ sort: textoOrden(siguiente) }),
    limpiar,
    consulta: {
      idPrioridad,
      idCategoria,
      idTecnico,
      q,
      vencidas: urgencia === 'vencidas',
      porVencer: urgencia === 'porVencer',
      sort: textoOrden(orden),
      ...parametrosDePeriodo(periodo),
    },
  };
}
