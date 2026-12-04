import { colorEstado, etiquetaEstado } from '../chartUtils.js';
import BarrasChart from './BarrasChart.jsx';
import ChartCard from './ChartCard.jsx';

/**
 * `onSeleccionar(codigo)` (opcional): hacer clic en una barra, o en su fila de la leyenda (la vía por
 * teclado), lleva a la bandeja con ese estado (#432).
 */
export default function EstadoBarChart({ datos, nivelTitulo, onSeleccionar }) {
  // Orden recibido (por `orden` del catálogo, CA-6); color desde `colorHex`.
  const items = (datos ?? []).map((d) => ({
    codigo: d.nombre,
    nombre: etiquetaEstado(d.nombre),
    valor: d.valor,
    color: colorEstado(d.colorHex),
  }));

  return (
    <ChartCard
      titulo="Solicitudes por estado"
      tipo="Gráfico de barras horizontales"
      items={items}
      nivelTitulo={nivelTitulo}
      onItemClick={onSeleccionar ? (item) => onSeleccionar(item.codigo) : undefined}
      etiquetaItem={(item) => `Ver solicitudes en estado ${item.nombre}`}
    >
      <BarrasChart
        items={items}
        horizontal
        etiquetaValor="Solicitudes"
        onItemClick={onSeleccionar ? (item) => onSeleccionar(item.codigo) : undefined}
      />
    </ChartCard>
  );
}
