import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { COLOR_PRIMARIO, COLOR_TEXTO_SUAVE, formatValor } from '../chartUtils.js';
import { etiquetaPunto } from '../format.js';
import ChartCard from './ChartCard.jsx';

const ALTO = 280;
const TICK = { fill: COLOR_TEXTO_SUAVE, fontSize: 12 };
const MARGEN = { top: 16, right: 16, bottom: 8, left: 0 };

/**
 * Tendencia de solicitudes registradas (`GET /dashboard/tendencia`): `datos` es
 * `[{ inicio: 'yyyy-MM-dd', valor }]` y `granularidad`, `dia | semana | mes`. Sin leyenda (la serie
 * puede tener decenas de puntos): el detalle va en "Ver datos".
 */
export default function TendenciaChart({ datos, granularidad = 'dia', nivelTitulo }) {
  const items = (datos ?? []).map((d) => ({
    nombre: etiquetaPunto(d.inicio, granularidad),
    valor: d.valor,
    color: COLOR_PRIMARIO,
  }));

  return (
    <ChartCard
      titulo="Tendencia de solicitudes"
      tipo="Gráfico de líneas"
      items={items}
      etiquetaValor="Solicitudes"
      nivelTitulo={nivelTitulo}
      ocultarLeyenda
    >
      <ResponsiveContainer
        width="100%"
        height={ALTO}
        initialDimension={{ width: 480, height: ALTO }}
      >
        <LineChart data={items} margin={MARGEN} accessibilityLayer={false}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="nombre" tick={TICK} interval="preserveStartEnd" minTickGap={24} />
          <YAxis allowDecimals={false} tick={TICK} width={32} />
          <Tooltip formatter={(valor) => [formatValor(valor), 'Solicitudes']} />
          <Line
            type="monotone"
            dataKey="valor"
            name="Solicitudes"
            stroke={COLOR_PRIMARIO}
            strokeWidth={2}
            dot={{ r: 3, fill: COLOR_PRIMARIO }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
