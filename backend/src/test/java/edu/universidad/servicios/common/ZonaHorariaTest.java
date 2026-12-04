package edu.universidad.servicios.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

class ZonaHorariaTest {

	@Test
	void hoyEsElDiaDeLimaAunqueUtcYaCambioDeDia() {
		Clock reloj = Clock.fixed(Instant.parse("2026-12-05T02:00:00Z"), ZoneOffset.UTC);

		assertThat(ZonaHoraria.hoy(reloj)).isEqualTo(LocalDate.of(2026, 12, 4));
	}

	@Test
	void convierteRangoInclusivoAIntervaloUtcSemiabierto() {
		ZonaHoraria.RangoUtc r = ZonaHoraria.rango(LocalDate.of(2026, 12, 4), LocalDate.of(2026, 12, 4));

		assertThat(r.desde()).isEqualTo(LocalDateTime.of(2026, 12, 4, 5, 0));
		assertThat(r.hastaExclusivo()).isEqualTo(LocalDateTime.of(2026, 12, 5, 5, 0));
	}

	@Test
	void extremosNulosQuedanSinAcotar() {
		assertThat(ZonaHoraria.rango(null, null)).isEqualTo(new ZonaHoraria.RangoUtc(null, null));
		assertThat(ZonaHoraria.rango(LocalDate.of(2026, 1, 1), null).hastaExclusivo()).isNull();
	}

	@Test
	void registroDe21hLimaCaeEnHoyLimaYNoEnElDiaSiguiente() {
		// 21:00 en Lima = 02:00 UTC del día siguiente
		LocalDateTime registroUtc = LocalDateTime.of(2026, 12, 5, 2, 0);
		LocalDate hoy = LocalDate.of(2026, 12, 4);

		ZonaHoraria.RangoUtc rangoHoy = ZonaHoraria.rango(hoy, hoy);
		ZonaHoraria.RangoUtc rangoSiguiente = ZonaHoraria.rango(hoy.plusDays(1), hoy.plusDays(1));

		assertThat(dentro(registroUtc, rangoHoy)).isTrue();
		assertThat(dentro(registroUtc, rangoSiguiente)).isFalse();
		assertThat(ZonaHoraria.aDiaLima(registroUtc)).isEqualTo(hoy);
	}

	@Test
	void desdePosteriorAHastaDevuelve400() {
		assertThatThrownBy(() -> ZonaHoraria.rango(LocalDate.of(2026, 12, 5), LocalDate.of(2026, 12, 4)))
			.isInstanceOfSatisfying(ResponseStatusException.class,
				e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
	}

	private static boolean dentro(LocalDateTime t, ZonaHoraria.RangoUtc r) {
		return !t.isBefore(r.desde()) && t.isBefore(r.hastaExclusivo());
	}
}
