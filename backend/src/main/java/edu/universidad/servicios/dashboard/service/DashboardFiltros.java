package edu.universidad.servicios.dashboard.service;

import java.time.LocalDate;

/**
 * Filtros que envía el cliente al dashboard (todos opcionales). {@code desde}/{@code hasta} son
 * días de Lima inclusivos (ADR-015) y acotan la fecha de REGISTRO. El alcance por rol (RN-16)
 * prevalece sobre {@code idArea} e {@code idTecnico}.
 */
public record DashboardFiltros(
	LocalDate desde,
	LocalDate hasta,
	Integer idArea,
	Integer idCategoria,
	Integer idPrioridad,
	String estado,
	Long idTecnico,
	Boolean soloVencidas
) {
	public static DashboardFiltros periodo(LocalDate desde, LocalDate hasta, Integer idArea) {
		return new DashboardFiltros(desde, hasta, idArea, null, null, null, null, null);
	}
}
