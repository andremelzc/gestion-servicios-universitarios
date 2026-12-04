package edu.universidad.servicios.dashboard.service;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/** Granularidad de la serie de tendencia. La semana empieza el lunes. */
public enum Granularidad {
	DIA,
	SEMANA,
	MES;

	/** Interpreta {@code dia|semana|mes} (sin distinguir mayúsculas); null equivale a {@code dia}. */
	public static Granularidad parse(String valor) {
		if (valor == null || valor.isBlank()) {
			return DIA;
		}
		return switch (valor.trim().toLowerCase()) {
			case "dia" -> DIA;
			case "semana" -> SEMANA;
			case "mes" -> MES;
			default -> throw new ResponseStatusException(
				HttpStatus.BAD_REQUEST,
				"granularidad debe ser dia, semana o mes"
			);
		};
	}

	/** Primer día del bucket que contiene a {@code dia}. */
	public LocalDate inicioBucket(LocalDate dia) {
		return switch (this) {
			case DIA -> dia;
			case SEMANA -> dia.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
			case MES -> dia.withDayOfMonth(1);
		};
	}

	public LocalDate siguiente(LocalDate inicioBucket) {
		return switch (this) {
			case DIA -> inicioBucket.plusDays(1);
			case SEMANA -> inicioBucket.plusWeeks(1);
			case MES -> inicioBucket.plusMonths(1);
		};
	}
}
