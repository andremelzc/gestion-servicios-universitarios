package edu.universidad.servicios.dashboard.dto;

/**
 * Variación porcentual (1 decimal) del periodo actual respecto al anterior:
 * {@code (actual - anterior) / anterior * 100}. Cada campo es null si el anterior es 0 o null.
 */
public record KpisVariacion(
	Double registradas,
	Double pendientes,
	Double atendidas,
	Double mttrHoras,
	Double vencidas,
	Double resueltasEnPeriodo
) {}
