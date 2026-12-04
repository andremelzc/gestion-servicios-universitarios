package edu.universidad.servicios.common;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/**
 * Zona horaria de negocio (ADR-015). Los rangos de fecha que envía el cliente
 * son días calendario de Lima, inclusivos en ambos extremos; la base de datos
 * guarda UTC. Esta clase es el único lugar que convierte entre ambos mundos.
 */
public final class ZonaHoraria {

	/** Zona de negocio. Perú no usa horario de verano. */
	public static final ZoneId LIMA = ZoneId.of("America/Lima");

	/** Desplazamiento fijo de Lima respecto a UTC (sin horario de verano). */
	public static final ZoneOffset OFFSET_LIMA = ZoneOffset.ofHours(-5);

	private ZonaHoraria() {}

	/** Intervalo semiabierto en UTC: {@code [desde, hastaExclusivo)}; los extremos pueden ser null. */
	public record RangoUtc(LocalDateTime desde, LocalDateTime hastaExclusivo) {}

	/** Día calendario actual en Lima según el reloj inyectado. */
	public static LocalDate hoy(Clock clock) {
		return LocalDate.now(clock.withZone(LIMA));
	}

	/** Instante UTC (sin zona) en que empieza el día {@code dia} en Lima. */
	public static LocalDateTime inicioDiaUtc(LocalDate dia) {
		return dia.atStartOfDay(LIMA).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime();
	}

	/**
	 * Convierte {@code desde}/{@code hasta} (inclusivas, hora de Lima) en el intervalo UTC
	 * {@code [desde 00:00 Lima, hasta+1 00:00 Lima)}. Cada extremo nulo queda sin acotar.
	 *
	 * @throws ResponseStatusException 400 si {@code desde} es posterior a {@code hasta}
	 */
	public static RangoUtc rango(LocalDate desde, LocalDate hasta) {
		validar(desde, hasta);
		return new RangoUtc(
			desde == null ? null : inicioDiaUtc(desde),
			hasta == null ? null : inicioDiaUtc(hasta.plusDays(1))
		);
	}

	public static void validar(LocalDate desde, LocalDate hasta) {
		if (desde != null && hasta != null && desde.isAfter(hasta)) {
			throw new ResponseStatusException(
				HttpStatus.BAD_REQUEST,
				"desde no puede ser posterior a hasta"
			);
		}
	}

	/** Fecha UTC (sin zona) convertida al día calendario de Lima. */
	public static LocalDate aDiaLima(LocalDateTime utc) {
		return utc.atOffset(ZoneOffset.UTC).atZoneSameInstant(LIMA).toLocalDate();
	}
}
