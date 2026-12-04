package edu.universidad.servicios.dashboard.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import java.time.OffsetDateTime;

/** Indicadores del periodo previo de igual duración (solo con {@code comparar=true}). */
public record KpisPeriodoAnterior(
	@JsonFormat(shape = JsonFormat.Shape.STRING) OffsetDateTime desde,
	@JsonFormat(shape = JsonFormat.Shape.STRING) OffsetDateTime hasta,
	long registradas,
	long pendientes,
	long atendidas,
	double porcentajeResueltas,
	Double mttrHoras,
	long vencidas,
	long resueltasEnPeriodo,
	Double cumplimientoSla
) {}
