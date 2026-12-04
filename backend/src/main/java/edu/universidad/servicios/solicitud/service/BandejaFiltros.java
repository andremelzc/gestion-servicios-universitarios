package edu.universidad.servicios.solicitud.service;

import java.time.LocalDate;
import java.util.List;

/**
 * Filtros opcionales de la bandeja operativa. Todas las fechas son días de Lima, inclusivos (ADR-015).
 */
public record BandejaFiltros(
        List<String> estados,
        Integer idPrioridad,
        Integer idCategoria,
        Long idTecnico,
        String q,
        LocalDate desde,
        LocalDate hasta,
        LocalDate resueltaDesde,
        LocalDate resueltaHasta,
        LocalDate cerradaDesde,
        LocalDate cerradaHasta,
        LocalDate limiteDesde,
        LocalDate limiteHasta,
        Boolean vencidas,
        Boolean porVencer
) {
}
