package edu.universidad.servicios.solicitud.repository;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import edu.universidad.servicios.solicitud.domain.Solicitud;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;
import org.springframework.data.jpa.domain.Specification;

class SolicitudSpecificationTest {

	@Test
	void creaPredicadoConTodosLosFiltrosYNormalizaTexto() {
		Root<Solicitud> root = mock(Root.class);
		CriteriaBuilder cb = mock(CriteriaBuilder.class);
		Predicate predicate = mock(Predicate.class);
		Path<Object> relation = mock(Path.class);
		Path<Object> field = mock(Path.class);
		when(root.get(anyString())).thenReturn(relation);
		when(relation.get(anyString())).thenReturn(field);
		when(cb.equal(any(), any())).thenReturn(predicate);
		when(cb.like(any(), anyString())).thenReturn(predicate);
		when(cb.lower(any())).thenReturn(
			mock(jakarta.persistence.criteria.Expression.class)
		);
		when(cb.or(any(Predicate[].class))).thenReturn(predicate);
		when(
			cb.greaterThanOrEqualTo(any(), any(LocalDateTime.class))
		).thenReturn(predicate);
		when(cb.lessThan(any(), any(LocalDateTime.class))).thenReturn(predicate);
		when(cb.and(any(Predicate[].class))).thenReturn(predicate);

		Specification<Solicitud> specification =
			SolicitudSpecification.conFiltros(
				7L,
				" RESUELTA ",
				3,
				2,
				"  Fuga  ",
				LocalDateTime.of(2025, 1, 1, 0, 0),
				LocalDateTime.of(2025, 12, 31, 23, 59)
			);

		assertThat(specification.toPredicate(root, null, cb)).isSameAs(
			predicate
		);
	}

	@Test
	void permiteFiltrosVaciosSinAgregarCondiciones() {
		Root<Solicitud> root = mock(Root.class);
		CriteriaBuilder cb = mock(CriteriaBuilder.class);
		Predicate predicate = mock(Predicate.class);
		when(cb.and(any(Predicate[].class))).thenReturn(predicate);

		assertThat(
			SolicitudSpecification.conFiltros(
				null,
				"  ",
				null,
				null,
				"",
				null,
				null
			).toPredicate(root, null, cb)
		).isSameAs(predicate);
	}

	@Test
	void bandejaAgregaBusquedaDeSolicitanteRangosYPorVencerConUmbralUnico() {
		Root<Solicitud> root = mock(Root.class);
		CriteriaBuilder cb = mock(CriteriaBuilder.class);
		Predicate predicate = mock(Predicate.class);
		Path<Object> relation = mock(Path.class);
		Path<Object> field = mock(Path.class);
		when(root.get(anyString())).thenReturn(relation);
		when(relation.get(anyString())).thenReturn(field);
		when(cb.lower(any())).thenReturn(mock(jakarta.persistence.criteria.Expression.class));
		when(cb.like(any(), anyString())).thenReturn(predicate);
		when(cb.or(any(Predicate[].class))).thenReturn(predicate);
		when(cb.and(any(Predicate[].class))).thenReturn(predicate);
		when(cb.greaterThanOrEqualTo(any(), any(LocalDateTime.class))).thenReturn(predicate);
		when(cb.lessThanOrEqualTo(any(), any(LocalDateTime.class))).thenReturn(predicate);
		when(cb.lessThan(any(), any(LocalDateTime.class))).thenReturn(predicate);
		when(cb.concat(any(jakarta.persistence.criteria.Expression.class), anyString()))
			.thenReturn(mock(jakarta.persistence.criteria.Expression.class));
		when(cb.concat(any(jakarta.persistence.criteria.Expression.class), any(jakarta.persistence.criteria.Expression.class)))
			.thenReturn(mock(jakarta.persistence.criteria.Expression.class));
		LocalDateTime ahora = LocalDateTime.of(2026, 12, 4, 12, 0);
		var rango = new edu.universidad.servicios.common.ZonaHoraria.RangoUtc(
			LocalDateTime.of(2026, 12, 4, 5, 0), LocalDateTime.of(2026, 12, 5, 5, 0));

		SolicitudSpecification.paraBandeja(new SolicitudSpecification.CriteriosBandeja(
			null, 1, null, null, null, null, "Ana", rango, rango, rango, rango, true, true, ahora
		)).toPredicate(root, null, cb);

		// solicitante: nombre, apellido, nombre completo y código institucional
		org.mockito.Mockito.verify(cb, org.mockito.Mockito.times(7)).like(any(), anyString());
		// por vencer: límite entre ahora y ahora + umbral (4 h), definido en SlaCalculator
		org.mockito.Mockito.verify(cb).lessThanOrEqualTo(any(), org.mockito.ArgumentMatchers.eq(
			ahora.plus(edu.universidad.servicios.solicitud.service.SlaCalculator.UMBRAL_POR_VENCER)));
		assertThat(edu.universidad.servicios.solicitud.service.SlaCalculator.UMBRAL_POR_VENCER)
			.isEqualTo(java.time.Duration.ofHours(4));
	}
}
