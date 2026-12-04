import { useId } from 'react';
import { describirPeriodo } from '../../../components/ui/rangoFechas.js';
import { esNumero } from '../format.js';
import KpiCard from './KpiCard.jsx';
import KpiGrid from './KpiGrid.jsx';
import './KpiResumen.css';

/**
 * Indicadores de `GET /dashboard/kpis` (API §3.4). `mttrHoras` es `null` sin solicitudes resueltas y
 * `cumplimientoSla`, sin solicitudes con SLA que evaluar. Con `comparar`, el backend añade `anterior`
 * (cifras del periodo anterior) y `variacion` (% de cambio por indicador) y cada tarjeta los muestra.
 * La región lleva un h2 "Indicadores clave", el mismo que muestra `WidgetEstado` al cargar o fallar.
 */
export default function KpiResumen({ datos, comparar = false }) {
  const tituloId = useId();
  const kpis = datos ?? {};
  const anterior = kpis.anterior ?? {};
  const variacion = kpis.variacion ?? {};
  // Props de comparación de cada tarjeta (los dos porcentajes no traen variación: solo el valor previo).
  const comparacion = (clave, { mejoraAlBajar = false } = {}) => ({
    comparando: comparar,
    anterior: anterior[clave],
    variacion: variacion[clave],
    mejoraAlBajar,
  });

  return (
    <section className="kpi-resumen" aria-labelledby={tituloId}>
      <h2 id={tituloId} className="kpi-resumen__titulo">
        Indicadores clave
      </h2>
      {comparar && kpis.anterior ? (
        <p className="kpi-resumen__comparando">
          Comparando con el periodo anterior: {describirPeriodo(kpis.anterior)}
        </p>
      ) : null}
      <KpiGrid etiqueta="Cifras del período">
        <KpiCard
          titulo="Registradas"
          valor={kpis.registradas}
          icono="inbox"
          tono="primario"
          {...comparacion('registradas')}
        />
        <KpiCard
          titulo="Pendientes"
          valor={kpis.pendientes}
          icono="clock"
          tono="advertencia"
          {...comparacion('pendientes', { mejoraAlBajar: true })}
        />
        <KpiCard
          titulo="Atendidas"
          valor={kpis.atendidas}
          icono="check"
          tono="violeta"
          {...comparacion('atendidas')}
        />
        <KpiCard
          titulo="Resueltas en el periodo"
          valor={kpis.resueltasEnPeriodo}
          icono="check"
          tono="exito"
          {...comparacion('resueltasEnPeriodo')}
        />
        <KpiCard
          titulo="% Resueltas"
          valor={kpis.porcentajeResueltas}
          unidad="%"
          icono="percent"
          tono="exito"
          {...comparacion('porcentajeResueltas')}
        />
        <KpiCard
          titulo="Cumplimiento del SLA"
          valor={kpis.cumplimientoSla}
          unidad="%"
          icono="percent"
          tono="primario"
          descripcion={
            esNumero(kpis.cumplimientoSla)
              ? undefined
              : 'Aún no hay solicitudes con plazo para evaluar.'
          }
          {...comparacion('cumplimientoSla')}
        />
        <KpiCard
          titulo="Tiempo medio de resolución"
          valor={kpis.mttrHoras}
          unidad="h"
          icono="clock"
          tono="neutro"
          descripcion={
            esNumero(kpis.mttrHoras) ? undefined : 'Aún no hay solicitudes resueltas en el período.'
          }
          {...comparacion('mttrHoras', { mejoraAlBajar: true })}
        />
        <KpiCard
          titulo="Vencidas"
          valor={kpis.vencidas}
          icono="alert"
          tono="peligro"
          destacada
          {...comparacion('vencidas', { mejoraAlBajar: true })}
        />
      </KpiGrid>
    </section>
  );
}
