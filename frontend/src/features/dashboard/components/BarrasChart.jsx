import {
  Bar,
  BarChart,
  LabelList,
  Rectangle,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { COLOR_TEXTO, COLOR_TEXTO_SUAVE, formatValor } from '../chartUtils.js';

const ALTO = 280;
const ALTO_MINIMO_HORIZONTAL = 96;
const ALTO_POR_BARRA = 44;
const TICK = { fill: COLOR_TEXTO_SUAVE, fontSize: 12 };

// Cada barra toma su color del item (tokens/colorHex), no el de la librería.
function BarraColor(props) {
  return <Rectangle {...props} fill={props.payload.color} />;
}

/**
 * Gráfico de barras con etiqueta de valor sobre cada barra (el color nunca es el
 * único indicador). `items`: [{ nombre, valor, color }]. Se usa dentro de `ChartCard`.
 * `onItemClick(item)`: con él, hacer clic en una barra la selecciona (cursor de mano); el equivalente
 * por teclado es la leyenda de `ChartCard`.
 */
export default function BarrasChart({ items, horizontal = false, etiquetaValor, onItemClick }) {
  // Horizontal: la altura crece con el número de barras (AUD-16: con una sola, una tarjeta de 280 px
  // con una barra enorme). El mínimo deja sitio al margen y a la etiqueta.
  const alto = horizontal
    ? Math.max(ALTO_MINIMO_HORIZONTAL, items.length * ALTO_POR_BARRA + 32)
    : ALTO;
  const margen = { top: 20, right: horizontal ? 32 : 8, bottom: 8, left: 8 };

  return (
    <ResponsiveContainer width="100%" height={alto} initialDimension={{ width: 480, height: ALTO }}>
      <BarChart
        data={items}
        layout={horizontal ? 'vertical' : 'horizontal'}
        margin={margen}
        accessibilityLayer={false}
      >
        {horizontal ? (
          <>
            <XAxis type="number" hide allowDecimals={false} />
            <YAxis type="category" dataKey="nombre" width={120} tick={TICK} interval={0} />
          </>
        ) : (
          <>
            <XAxis dataKey="nombre" tick={TICK} interval={0} />
            <YAxis allowDecimals={false} tick={TICK} width={32} />
          </>
        )}
        <Tooltip
          cursor={{ fill: 'rgba(17, 24, 39, 0.06)' }}
          formatter={(valor) => [formatValor(valor), etiquetaValor]}
        />
        <Bar
          dataKey="valor"
          maxBarSize={56}
          name={etiquetaValor}
          shape={BarraColor}
          onClick={onItemClick ? (barra) => onItemClick(barra.payload ?? barra) : undefined}
          cursor={onItemClick ? 'pointer' : undefined}
          isAnimationActive={false}
        >
          <LabelList
            dataKey="valor"
            position={horizontal ? 'right' : 'top'}
            formatter={formatValor}
            fill={COLOR_TEXTO}
            fontSize={12}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
