package edu.universidad.servicios.dashboard.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import java.time.OffsetDateTime;

/**
 * {@code desde}/{@code hasta} reflejan el rango en hora de Lima (offset -05:00): inicio del primer
 * día y último segundo del último día. {@code anterior} y {@code variacion} solo se informan con
 * {@code comparar=true}.
 */
public record KpisResponse(
	@JsonFormat(shape = JsonFormat.Shape.STRING) OffsetDateTime desde,
	@JsonFormat(shape = JsonFormat.Shape.STRING) OffsetDateTime hasta,
	long registradas,
	long pendientes,
	long atendidas,
	double porcentajeResueltas,
	Double mttrHoras,
	long vencidas,
	long resueltasEnPeriodo,
	Double cumplimientoSla,
	KpisPeriodoAnterior anterior,
	KpisVariacion variacion
) {}
