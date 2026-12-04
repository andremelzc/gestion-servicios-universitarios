package edu.universidad.servicios.dashboard.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import edu.universidad.servicios.dashboard.dto.KpisResponse;
import edu.universidad.servicios.dashboard.dto.TendenciaItem;
import edu.universidad.servicios.dashboard.repository.DashboardConsulta;
import edu.universidad.servicios.dashboard.repository.DashboardKpis;
import edu.universidad.servicios.dashboard.repository.DashboardRepository;
import edu.universidad.servicios.usuario.domain.Area;
import edu.universidad.servicios.usuario.domain.Rol;
import edu.universidad.servicios.usuario.domain.Usuario;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

class DashboardServiceTest {

	private final DashboardRepository repository = mock(
		DashboardRepository.class
	);
	private final DashboardService service = new DashboardService(
		repository,
		new ScopeResolver(),
		Clock.fixed(Instant.parse("2026-10-16T12:00:00Z"), ZoneOffset.UTC)
	);
	private final LocalDate desde = LocalDate.of(2026, 10, 1);
	private final LocalDate hasta = LocalDate.of(2026, 10, 15);

	@Test
	void calculaPorcentajeConUnDecimalYExponeFechasEnHoraDeLima() {
		Usuario admin = usuario("ROLE_ADMIN", 1L, null);
		when(repository.kpis(consulta(desde, hasta, null, null))).thenReturn(
			new DashboardKpis(150, 50, 100, new BigDecimal("9.4"), 3, 8, 6)
		);

		KpisResponse respuesta = service.kpis(admin, filtros(desde, hasta, null), false);

		assertThat(respuesta.desde().toString()).isEqualTo("2026-10-01T00:00-05:00");
		assertThat(respuesta.hasta().toString()).isEqualTo("2026-10-15T23:59:59-05:00");
		assertThat(respuesta.porcentajeResueltas()).isEqualTo(66.7);
		assertThat(respuesta.mttrHoras()).isEqualTo(9.4);
		assertThat(respuesta.vencidas()).isEqualTo(3);
		assertThat(respuesta.resueltasEnPeriodo()).isEqualTo(8);
		assertThat(respuesta.cumplimientoSla()).isEqualTo(75.0);
		assertThat(respuesta.anterior()).isNull();
		assertThat(respuesta.variacion()).isNull();
	}

	@Test
	void sinDatosPorcentajeCeroMttrYCumplimientoNulosConRangoDeTreintaDiasEnLima() {
		Usuario admin = usuario("ROLE_ADMIN", 1L, null);
		// 2026-10-16T12:00Z = 07:00 en Lima: hoy es el 16
		LocalDate inicio = LocalDate.of(2026, 9, 17);
		LocalDate fin = LocalDate.of(2026, 10, 16);
		when(repository.kpis(consulta(inicio, fin, null, null))).thenReturn(
			new DashboardKpis(0, 0, 0, null, 0, 0, 0)
		);

		KpisResponse respuesta = service.kpis(admin, filtros(null, null, null), false);

		assertThat(respuesta.registradas()).isZero();
		assertThat(respuesta.porcentajeResueltas()).isZero();
		assertThat(respuesta.mttrHoras()).isNull();
		assertThat(respuesta.cumplimientoSla()).isNull();
		verify(repository).kpis(consulta(inicio, fin, null, null));
	}

	@Test
	void hoyEsElDiaDeLimaAunqueUtcYaSeaElSiguiente() {
		DashboardService tarde = new DashboardService(
			repository,
			new ScopeResolver(),
			Clock.fixed(Instant.parse("2026-10-17T02:00:00Z"), ZoneOffset.UTC)
		);
		LocalDate fin = LocalDate.of(2026, 10, 16);
		when(repository.kpis(consulta(fin.minusDays(29), fin, null, null))).thenReturn(
			new DashboardKpis(0, 0, 0, null, 0, 0, 0)
		);

		KpisResponse respuesta = tarde.kpis(usuario("ROLE_ADMIN", 1L, null), filtros(null, null, null), false);

		assertThat(respuesta.hasta().toString()).isEqualTo("2026-10-16T23:59:59-05:00");
	}

	@Test
	void compararCalculaPeriodoAnteriorDeIgualDuracionYVariaciones() {
		Usuario admin = usuario("ROLE_ADMIN", 1L, null);
		// actual 1-15 oct (15 días) -> anterior 16-30 sep
		LocalDate antDesde = LocalDate.of(2026, 9, 16);
		LocalDate antHasta = LocalDate.of(2026, 9, 30);
		when(repository.kpis(consulta(desde, hasta, null, null))).thenReturn(
			new DashboardKpis(30, 10, 20, new BigDecimal("6.0"), 3, 10, 9)
		);
		when(repository.kpis(consulta(antDesde, antHasta, null, null))).thenReturn(
			new DashboardKpis(20, 0, 10, new BigDecimal("8.0"), 6, 0, 0)
		);

		KpisResponse r = service.kpis(admin, filtros(desde, hasta, null), true);

		assertThat(r.anterior().desde().toString()).isEqualTo("2026-09-16T00:00-05:00");
		assertThat(r.anterior().hasta().toString()).isEqualTo("2026-09-30T23:59:59-05:00");
		assertThat(r.anterior().registradas()).isEqualTo(20);
		assertThat(r.anterior().porcentajeResueltas()).isEqualTo(50.0);
		assertThat(r.anterior().cumplimientoSla()).isNull();
		assertThat(r.cumplimientoSla()).isEqualTo(90.0);
		assertThat(r.variacion().registradas()).isEqualTo(50.0);
		assertThat(r.variacion().atendidas()).isEqualTo(100.0);
		assertThat(r.variacion().mttrHoras()).isEqualTo(-25.0);
		assertThat(r.variacion().vencidas()).isEqualTo(-50.0);
		// anterior 0 -> null
		assertThat(r.variacion().pendientes()).isNull();
		assertThat(r.variacion().resueltasEnPeriodo()).isNull();
	}

	@Test
	void supervisorIgnoraAreaSolicitadaParaTodosLosIndicadores() {
		Usuario supervisor = usuario("ROLE_SUPERVISOR", 4L, 3);
		PageRequest pagina = PageRequest.of(0, 10);
		DashboardFiltros f = filtros(desde, hasta, 999);
		DashboardConsulta esperada = consulta(desde, hasta, 3, null);
		when(repository.kpis(esperada)).thenReturn(new DashboardKpis(0, 0, 0, null, 0, 0, 0));

		service.kpis(supervisor, f, false);
		service.porCategoria(supervisor, f);
		service.porPrioridad(supervisor, f);
		service.porEstado(supervisor, f);
		service.porResponsable(supervisor, f);
		service.tendencia(supervisor, f, "dia");
		service.vencidas(supervisor, f, pagina);

		verify(repository).kpis(esperada);
		verify(repository).porCategoria(esperada);
		verify(repository).porPrioridad(esperada);
		verify(repository).porEstado(esperada);
		verify(repository).porResponsable(esperada);
		verify(repository).tendenciaDiaria(esperada);
		verify(repository).vencidas(esperada, pagina);
	}

	@Test
	void tecnicoSoloConsultaSusAsignadasIgnorandoIdTecnicoAjenoYAdminPuedeFiltrarAreaYTecnico() {
		Usuario tecnico = usuario("ROLE_TECNICO", 8L, 3);
		DashboardFiltros ajeno = new DashboardFiltros(desde, hasta, 999, 2, 1, "ASIGNADA", 77L, true);
		DashboardConsulta propia = DashboardConsulta.de(desde, hasta, null, 8L, 2, 1, "ASIGNADA", true);
		when(repository.kpis(propia)).thenReturn(new DashboardKpis(0, 0, 0, null, 0, 0, 0));
		service.kpis(tecnico, ajeno, false);
		verify(repository).kpis(propia);

		Usuario admin = usuario("ROLE_ADMIN", 1L, null);
		service.porEstado(admin, new DashboardFiltros(desde, hasta, 3, null, null, null, 77L, null));
		verify(repository).porEstado(consulta(desde, hasta, 3, 77L));
	}

	@Test
	void supervisorPuedeFiltrarPorTecnicoDentroDeSuArea() {
		Usuario supervisor = usuario("ROLE_SUPERVISOR", 4L, 3);
		service.porCategoria(supervisor, new DashboardFiltros(desde, hasta, null, null, null, null, 77L, null));
		verify(repository).porCategoria(consulta(desde, hasta, 3, 77L));
	}

	@Test
	void tendenciaCompletaBucketsVaciosYAgrupaPorSemanaDesdeElLunes() {
		Usuario admin = usuario("ROLE_ADMIN", 1L, null);
		// 2026-10-01 es jueves; semanas: 28-sep, 5-oct, 12-oct
		when(repository.tendenciaDiaria(consulta(desde, hasta, null, null))).thenReturn(List.of(
			new TendenciaItem(LocalDate.of(2026, 10, 1), 2),
			new TendenciaItem(LocalDate.of(2026, 10, 4), 1),
			new TendenciaItem(LocalDate.of(2026, 10, 14), 5)
		));

		List<TendenciaItem> semanas = service.tendencia(admin, filtros(desde, hasta, null), "semana");
		List<TendenciaItem> dias = service.tendencia(admin, filtros(desde, hasta, null), "dia");
		List<TendenciaItem> meses = service.tendencia(admin, filtros(desde, hasta, null), "mes");

		assertThat(semanas).containsExactly(
			new TendenciaItem(LocalDate.of(2026, 9, 28), 3),
			new TendenciaItem(LocalDate.of(2026, 10, 5), 0),
			new TendenciaItem(LocalDate.of(2026, 10, 12), 5)
		);
		assertThat(dias).hasSize(15);
		assertThat(dias.get(0)).isEqualTo(new TendenciaItem(desde, 2));
		assertThat(dias.get(1).valor()).isZero();
		assertThat(meses).containsExactly(new TendenciaItem(LocalDate.of(2026, 10, 1), 8));
	}

	@Test
	void granularidadInvalidaYEstadoDesconocidoRespondenBadRequest() {
		Usuario admin = usuario("ROLE_ADMIN", 1L, null);
		assertThatThrownBy(() -> service.tendencia(admin, filtros(desde, hasta, null), "anio"))
			.isInstanceOf(ResponseStatusException.class)
			.extracting("statusCode")
			.isEqualTo(HttpStatus.BAD_REQUEST);
		assertThatThrownBy(() -> service.kpis(admin,
			new DashboardFiltros(desde, hasta, null, null, null, "XYZ", null, null), false))
			.isInstanceOf(ResponseStatusException.class)
			.extracting("statusCode")
			.isEqualTo(HttpStatus.BAD_REQUEST);
	}

	@Test
	void rangoInvertidoRespondeBadRequestSinConsultarRepositorio() {
		assertThatThrownBy(() ->
			service.kpis(usuario("ROLE_ADMIN", 1L, null), filtros(hasta, desde, null), false)
		)
			.isInstanceOf(ResponseStatusException.class)
			.extracting("statusCode")
			.isEqualTo(HttpStatus.BAD_REQUEST);
		verifyNoInteractions(repository);
	}

	private DashboardFiltros filtros(LocalDate d, LocalDate h, Integer idArea) {
		return DashboardFiltros.periodo(d, h, idArea);
	}

	private DashboardConsulta consulta(LocalDate d, LocalDate h, Integer idArea, Long idTecnico) {
		return DashboardConsulta.de(d, h, idArea, idTecnico);
	}

	private Usuario usuario(String nombreRol, Long id, Integer idArea) {
		Rol rol = new Rol();
		rol.setNombre(nombreRol);
		Usuario actor = new Usuario();
		actor.setId(id);
		actor.setRol(rol);
		if (idArea != null) {
			Area area = new Area();
			area.setId(idArea);
			actor.setArea(area);
		}
		return actor;
	}
}
