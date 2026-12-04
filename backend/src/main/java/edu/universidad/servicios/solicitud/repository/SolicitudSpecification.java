package edu.universidad.servicios.solicitud.repository;

import edu.universidad.servicios.common.ZonaHoraria.RangoUtc;
import edu.universidad.servicios.solicitud.domain.Solicitud;
import edu.universidad.servicios.solicitud.service.SlaCalculator;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.util.StringUtils;

public class SolicitudSpecification {

    /** Estados en los que la solicitud ya fue atendida; no pueden estar vencidas ni por vencer. */
    private static final List<String> ESTADOS_ATENDIDOS = List.of("RESUELTA", "CERRADA");

    private SolicitudSpecification() {
    }

    /** Filtros de la bandeja operativa. Los rangos ya vienen en UTC semiabierto (ver ZonaHoraria). */
    public record CriteriosBandeja(
            Long tecnicoAsignadoId,
            Integer areaCategoriaId,
            List<String> estados,
            Integer prioridadId,
            Integer categoriaId,
            Long filtroTecnicoId,
            String textoBusqueda,
            RangoUtc registro,
            RangoUtc resolucion,
            RangoUtc cierre,
            RangoUtc limiteSla,
            Boolean soloVencidas,
            Boolean soloPorVencer,
            LocalDateTime ahora
    ) {
    }

    /** Filtros de "mis solicitudes" (y base común). {@code hastaExclusivo} no es inclusivo. */
    public static Specification<Solicitud> conFiltros(
            Long usuarioSolicitanteId,
            String estadoCodigo,
            Integer categoriaId,
            Integer prioridadId,
            String textoBusqueda,
            LocalDateTime fechaDesde,
            LocalDateTime hastaExclusivo
    ) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (usuarioSolicitanteId != null) {
                predicates.add(cb.equal(root.get("solicitante").get("id"), usuarioSolicitanteId));
            }
            if (StringUtils.hasText(estadoCodigo)) {
                predicates.add(cb.equal(root.get("estado").get("codigo"), estadoCodigo.trim()));
            }
            if (categoriaId != null) {
                predicates.add(cb.equal(root.get("categoria").get("id"), categoriaId));
            }
            if (prioridadId != null) {
                predicates.add(cb.equal(root.get("prioridad").get("id"), prioridadId));
            }
            agregarTexto(predicates, root, cb, textoBusqueda, false);
            agregarRango(predicates, cb, root.get("fechaRegistro"),
                    new RangoUtc(fechaDesde, hastaExclusivo));

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    public static Specification<Solicitud> paraBandeja(CriteriosBandeja c) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (c.tecnicoAsignadoId() != null) {
                predicates.add(cb.equal(root.get("tecnicoAsignado").get("id"), c.tecnicoAsignadoId()));
            }
            if (c.areaCategoriaId() != null) {
                predicates.add(cb.equal(root.get("categoria").get("area").get("id"), c.areaCategoriaId()));
            }
            if (c.estados() != null && !c.estados().isEmpty()) {
                List<String> cleanEstados = c.estados().stream()
                        .filter(StringUtils::hasText)
                        .map(String::trim)
                        .toList();
                if (!cleanEstados.isEmpty()) {
                    predicates.add(root.get("estado").get("codigo").in(cleanEstados));
                }
            }
            if (c.prioridadId() != null) {
                predicates.add(cb.equal(root.get("prioridad").get("id"), c.prioridadId()));
            }
            if (c.categoriaId() != null) {
                predicates.add(cb.equal(root.get("categoria").get("id"), c.categoriaId()));
            }
            if (c.filtroTecnicoId() != null) {
                predicates.add(cb.equal(root.get("tecnicoAsignado").get("id"), c.filtroTecnicoId()));
            }
            agregarTexto(predicates, root, cb, c.textoBusqueda(), true);
            agregarRango(predicates, cb, root.get("fechaRegistro"), c.registro());
            agregarRango(predicates, cb, root.get("fechaResolucion"), c.resolucion());
            agregarRango(predicates, cb, root.get("fechaCierre"), c.cierre());
            agregarRango(predicates, cb, root.get("fechaLimiteSla"), c.limiteSla());

            LocalDateTime ahora = c.ahora() != null ? c.ahora() : LocalDateTime.now();
            if (Boolean.TRUE.equals(c.soloVencidas())) {
                Predicate noFinal = cb.isFalse(root.get("estado").get("esFinal"));
                Predicate tieneSla = cb.isNotNull(root.get("fechaLimiteSla"));
                Predicate vencida = cb.lessThan(root.get("fechaLimiteSla"), ahora);
                predicates.add(cb.and(noFinal, tieneSla, vencida));
            }
            if (Boolean.TRUE.equals(c.soloPorVencer())) {
                predicates.add(cb.not(root.get("estado").get("codigo").in(ESTADOS_ATENDIDOS)));
                predicates.add(cb.greaterThanOrEqualTo(root.get("fechaLimiteSla"), ahora));
                predicates.add(cb.lessThanOrEqualTo(root.get("fechaLimiteSla"),
                        ahora.plus(SlaCalculator.UMBRAL_POR_VENCER)));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    /**
     * Búsqueda textual única: código, título y descripción; con {@code incluirSolicitante}
     * también nombre, apellido, nombre completo y código institucional del solicitante.
     */
    private static void agregarTexto(List<Predicate> predicates, Root<Solicitud> root,
                                     CriteriaBuilder cb, String texto, boolean incluirSolicitante) {
        if (!StringUtils.hasText(texto)) {
            return;
        }
        String pattern = "%" + texto.trim().toLowerCase() + "%";
        List<Predicate> opciones = new ArrayList<>();
        opciones.add(cb.like(cb.lower(root.get("codigo")), pattern));
        opciones.add(cb.like(cb.lower(root.get("titulo")), pattern));
        opciones.add(cb.like(cb.lower(root.get("descripcion")), pattern));
        if (incluirSolicitante) {
            Path<String> nombre = root.get("solicitante").get("nombre");
            Path<String> apellido = root.get("solicitante").get("apellido");
            opciones.add(cb.like(cb.lower(nombre), pattern));
            opciones.add(cb.like(cb.lower(apellido), pattern));
            opciones.add(cb.like(cb.lower(cb.concat(cb.concat(nombre, " "), apellido)), pattern));
            opciones.add(cb.like(cb.lower(root.get("solicitante").get("codigoInstitucional")), pattern));
        }
        predicates.add(cb.or(opciones.toArray(new Predicate[0])));
    }

    private static void agregarRango(List<Predicate> predicates, CriteriaBuilder cb,
                                     Path<LocalDateTime> campo, RangoUtc rango) {
        if (rango == null) {
            return;
        }
        if (rango.desde() != null) {
            predicates.add(cb.greaterThanOrEqualTo(campo, rango.desde()));
        }
        if (rango.hastaExclusivo() != null) {
            predicates.add(cb.lessThan(campo, rango.hastaExclusivo()));
        }
    }
}
