import { CODIGOS_ESTADO } from '../../../components/ui/catalogos.js';
import { useParametrosUrl } from '../../../components/ui/filtrosUrl.js';
import {
  escribirPeriodo,
  leerPeriodo,
  parametrosDePeriodo,
  rangoDeAtajo,
} from '../../../components/ui/rangoFechas.js';

export const GRANULARIDADES = [
  { id: 'dia', nombre: 'Por día' },
  { id: 'semana', nombre: 'Por semana' },
  { id: 'mes', nombre: 'Por mes' },
];

// Filtros de dimensión (sin periodo): los que se muestran como chips y borra "Limpiar".
const DIMENSIONES_VACIAS = {
  idArea: '',
  idCategoria: '',
  idPrioridad: '',
  estado: '',
  idTecnico: '',
  soloVencidas: '',
};

/**
 * Filtros del dashboard en la URL (#432), así la pantalla se puede recargar y compartir: periodo
 * (`periodo`, `desde`, `hasta`; por defecto "Último mes", ADR-015), `idArea` (solo ADMIN, RN-16),
 * `idCategoria`, `idPrioridad`, `estado`, `idTecnico`, `soloVencidas`, `comparar` y `granularidad`
 * de la tendencia. No hay botón "Aplicar": cada cambio actualiza la URL y, con ella, los widgets.
 *
 * `filtros` son los parámetros comunes de todos los widgets; `comparar` y `granularidad` se
 * añaden solo en los dos widgets que los usan (así un cambio no recarga el resto).
 */
export default function useFiltrosDashboard({ esAdmin = false } = {}) {
  const [params, cambiarUrl] = useParametrosUrl();

  const periodo = leerPeriodo(params, { porDefecto: rangoDeAtajo('mes') });
  const valor = (clave) => params.get(clave) ?? '';
  const estado = CODIGOS_ESTADO.includes(valor('estado')) ? valor('estado') : '';
  const granularidad = GRANULARIDADES.some((g) => g.id === valor('granularidad'))
    ? valor('granularidad')
    : 'dia';
  const soloVencidas = valor('soloVencidas') === '1';
  const idArea = esAdmin ? valor('idArea') : '';

  const cambiarPeriodo = (nuevo) => {
    const siguiente = escribirPeriodo(new URLSearchParams(), nuevo);
    cambiarUrl({
      periodo: siguiente.get('periodo'),
      desde: siguiente.get('desde'),
      hasta: siguiente.get('hasta'),
    });
  };

  const actual = {
    idArea,
    idCategoria: valor('idCategoria'),
    idPrioridad: valor('idPrioridad'),
    estado,
    idTecnico: valor('idTecnico'),
    soloVencidas,
  };

  return {
    periodo,
    ...actual,
    comparar: valor('comparar') === '1',
    granularidad,
    cambiar: cambiarUrl,
    cambiarPeriodo,
    // Vuelve al periodo por defecto y quita todas las dimensiones; comparar y granularidad se conservan.
    limpiar: () => cambiarUrl({ ...DIMENSIONES_VACIAS, periodo: '', desde: '', hasta: '' }),
    esPeriodoPorDefecto: periodo.atajo === 'mes',
    filtros: {
      ...parametrosDePeriodo(periodo),
      ...Object.fromEntries(Object.entries(actual).filter(([, v]) => v !== '' && v !== false)),
    },
  };
}
