package edu.universidad.servicios.dashboard.repository;

import edu.universidad.servicios.common.ZonaHoraria;
import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Parámetros ya resueltos de una consulta del dashboard. El periodo es el intervalo UTC
 * semiabierto {@code [desde, hastaExclusivo)} (ver {@link ZonaHoraria}) y se aplica a la
 * fecha de REGISTRO; el resto son filtros opcionales (null = sin filtrar).
 */
public record DashboardConsulta(
	LocalDateTime desde,
	LocalDateTime hastaExclusivo,
	Integer idArea,
	Long idTecnico,
	Integer idCategoria,
	Integer idPrioridad,
	String estado,
	boolean soloVencidas
) {
	/** Atajo: periodo en días de Lima (inclusivos) más área y técnico. */
	public static DashboardConsulta de(
		LocalDate desde,
		LocalDate hasta,
		Integer idArea,
		Long idTecnico
	) {
		return de(desde, hasta, idArea, idTecnico, null, null, null, false);
	}

	public static DashboardConsulta de(
		LocalDate desde,
		LocalDate hasta,
		Integer idArea,
		Long idTecnico,
		Integer idCategoria,
		Integer idPrioridad,
		String estado,
		boolean soloVencidas
	) {
		ZonaHoraria.RangoUtc r = ZonaHoraria.rango(desde, hasta);
		return new DashboardConsulta(
			r.desde(),
			r.hastaExclusivo(),
			idArea,
			idTecnico,
			idCategoria,
			idPrioridad,
			estado,
			soloVencidas
		);
	}
}
