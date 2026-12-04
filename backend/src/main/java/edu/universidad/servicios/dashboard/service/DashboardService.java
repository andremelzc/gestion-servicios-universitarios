package edu.universidad.servicios.dashboard.service;

import edu.universidad.servicios.common.ZonaHoraria;
import edu.universidad.servicios.dashboard.dto.KpisPeriodoAnterior;
import edu.universidad.servicios.dashboard.dto.KpisResponse;
import edu.universidad.servicios.dashboard.dto.KpisVariacion;
import edu.universidad.servicios.dashboard.dto.SerieEstadoItem;
import edu.universidad.servicios.dashboard.dto.SerieItem;
import edu.universidad.servicios.dashboard.dto.TendenciaItem;
import edu.universidad.servicios.dashboard.repository.DashboardConsulta;
import edu.universidad.servicios.dashboard.repository.DashboardKpis;
import edu.universidad.servicios.dashboard.repository.DashboardRepository;
import edu.universidad.servicios.solicitud.dto.SolicitudResumenResponse;
import edu.universidad.servicios.usuario.domain.Usuario;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/**
 * Indicadores del dashboard. Reglas comunes:
 * <ul>
 *   <li>Periodo = días de Lima inclusivos (ADR-015) sobre la fecha de registro; por defecto los
 *       últimos 30 días contando hoy (hora de Lima).</li>
 *   <li>El alcance por rol (RN-16) manda: el supervisor queda acotado a su área y el técnico a
 *       sus asignadas; si un técnico envía {@code idTecnico} de otra persona se IGNORA (no hay
 *       error, solo ve lo suyo).</li>
 * </ul>
 */
@Service
public class DashboardService {

    private static final Set<String> ESTADOS = Set.of(
        "REGISTRADA", "EN_EVALUACION", "ASIGNADA", "EN_ATENCION", "RESUELTA", "CERRADA");

    private final DashboardRepository repository;
    private final ScopeResolver scopeResolver;
    private final Clock clock;

    public DashboardService(DashboardRepository repository, ScopeResolver scopeResolver, Clock clock) {
        this.repository = repository;
        this.scopeResolver = scopeResolver;
        this.clock = clock;
    }

    public KpisResponse kpis(Usuario actor, DashboardFiltros filtros, boolean comparar) {
        Contexto ctx = contexto(actor, filtros);
        DashboardKpis kpis = repository.kpis(ctx.consulta());
        KpisPeriodoAnterior anterior = null;
        KpisVariacion variacion = null;
        if (comparar) {
            long dias = ChronoUnit.DAYS.between(ctx.inicio(), ctx.fin()) + 1;
            LocalDate anteriorFin = ctx.inicio().minusDays(1);
            LocalDate anteriorInicio = ctx.inicio().minusDays(dias);
            DashboardKpis previos = repository.kpis(consulta(ctx, anteriorInicio, anteriorFin));
            anterior = new KpisPeriodoAnterior(
                inicioOffset(anteriorInicio), finOffset(anteriorFin),
                previos.registradas(), previos.pendientes(), previos.atendidas(),
                porcentaje(previos), mttr(previos), previos.vencidas(),
                previos.resueltasEnPeriodo(), cumplimiento(previos));
            variacion = new KpisVariacion(
                variacion(kpis.registradas(), (double) previos.registradas()),
                variacion(kpis.pendientes(), (double) previos.pendientes()),
                variacion(kpis.atendidas(), (double) previos.atendidas()),
                variacion(mttr(kpis), mttr(previos)),
                variacion(kpis.vencidas(), (double) previos.vencidas()),
                variacion(kpis.resueltasEnPeriodo(), (double) previos.resueltasEnPeriodo()));
        }
        return new KpisResponse(
            inicioOffset(ctx.inicio()), finOffset(ctx.fin()),
            kpis.registradas(), kpis.pendientes(), kpis.atendidas(), porcentaje(kpis),
            mttr(kpis), kpis.vencidas(), kpis.resueltasEnPeriodo(), cumplimiento(kpis),
            anterior, variacion);
    }

    public List<SerieItem> porCategoria(Usuario actor, DashboardFiltros filtros) {
        return repository.porCategoria(contexto(actor, filtros).consulta());
    }

    public List<SerieItem> porPrioridad(Usuario actor, DashboardFiltros filtros) {
        return repository.porPrioridad(contexto(actor, filtros).consulta());
    }

    public List<SerieEstadoItem> porEstado(Usuario actor, DashboardFiltros filtros) {
        return repository.porEstado(contexto(actor, filtros).consulta());
    }

    public List<SerieItem> porResponsable(Usuario actor, DashboardFiltros filtros) {
        return repository.porResponsable(contexto(actor, filtros).consulta());
    }

    public Page<SolicitudResumenResponse> vencidas(Usuario actor, DashboardFiltros filtros, Pageable pageable) {
        return repository.vencidas(contexto(actor, filtros).consulta(), pageable);
    }

    /**
     * Solicitudes registradas por bucket (día, semana que empieza el lunes, o mes) en hora de Lima.
     * La serie es continua: los buckets sin registros valen 0. Los buckets de los extremos cuentan
     * solo los días dentro del periodo pedido.
     */
    public List<TendenciaItem> tendencia(Usuario actor, DashboardFiltros filtros, String granularidad) {
        Granularidad g = Granularidad.parse(granularidad);
        Contexto ctx = contexto(actor, filtros);
        Map<LocalDate, Long> porBucket = new TreeMap<>();
        for (TendenciaItem dia : repository.tendenciaDiaria(ctx.consulta())) {
            porBucket.merge(g.inicioBucket(dia.inicio()), dia.valor(), Long::sum);
        }
        List<TendenciaItem> serie = new ArrayList<>();
        for (LocalDate b = g.inicioBucket(ctx.inicio()); !b.isAfter(ctx.fin()); b = g.siguiente(b)) {
            serie.add(new TendenciaItem(b, porBucket.getOrDefault(b, 0L)));
        }
        return serie;
    }

    private Contexto contexto(Usuario actor, DashboardFiltros f) {
        DashboardScope scope = scopeResolver.resolve(actor, f.idArea());
        LocalDate fin = f.hasta() == null ? ZonaHoraria.hoy(clock) : f.hasta();
        LocalDate inicio = f.desde() == null ? fin.minusDays(29) : f.desde();
        ZonaHoraria.validar(inicio, fin);
        // El alcance del rol manda: un técnico siempre ve lo suyo, aunque envíe otro idTecnico.
        Long idTecnico = scope.idTecnico() != null ? scope.idTecnico() : f.idTecnico();
        String estado = f.estado() == null || f.estado().isBlank() ? null : f.estado().trim().toUpperCase();
        if (estado != null && !ESTADOS.contains(estado)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "estado desconocido: " + estado);
        }
        DashboardConsulta consulta = DashboardConsulta.de(inicio, fin, scope.idArea(), idTecnico,
            f.idCategoria(), f.idPrioridad(), estado, Boolean.TRUE.equals(f.soloVencidas()));
        return new Contexto(inicio, fin, consulta);
    }

    private static DashboardConsulta consulta(Contexto ctx, LocalDate inicio, LocalDate fin) {
        DashboardConsulta base = ctx.consulta();
        return DashboardConsulta.de(inicio, fin, base.idArea(), base.idTecnico(), base.idCategoria(),
            base.idPrioridad(), base.estado(), base.soloVencidas());
    }

    private static OffsetDateTime inicioOffset(LocalDate dia) {
        return dia.atStartOfDay(ZonaHoraria.LIMA).toOffsetDateTime();
    }

    private static OffsetDateTime finOffset(LocalDate dia) {
        return dia.plusDays(1).atStartOfDay(ZonaHoraria.LIMA).toOffsetDateTime().minusSeconds(1);
    }

    private static double porcentaje(DashboardKpis k) {
        return k.registradas() == 0 ? 0 : BigDecimal.valueOf(k.atendidas())
            .multiply(BigDecimal.valueOf(100))
            .divide(BigDecimal.valueOf(k.registradas()), 1, RoundingMode.HALF_UP)
            .doubleValue();
    }

    private static Double mttr(DashboardKpis k) {
        return k.mttrHoras() == null ? null : k.mttrHoras().doubleValue();
    }

    /** Porcentaje (1 decimal) de resueltas a tiempo; null si no hubo resueltas en el periodo. */
    private static Double cumplimiento(DashboardKpis k) {
        if (k.resueltasEnPeriodo() == 0) {
            return null;
        }
        return BigDecimal.valueOf(k.resueltasATiempo())
            .multiply(BigDecimal.valueOf(100))
            .divide(BigDecimal.valueOf(k.resueltasEnPeriodo()), 1, RoundingMode.HALF_UP)
            .doubleValue();
    }

    private static Double variacion(Double actual, Double anterior) {
        if (actual == null || anterior == null || anterior == 0) {
            return null;
        }
        return BigDecimal.valueOf(actual - anterior)
            .multiply(BigDecimal.valueOf(100))
            .divide(BigDecimal.valueOf(anterior), 1, RoundingMode.HALF_UP)
            .doubleValue();
    }

    private static Double variacion(long actual, Double anterior) {
        return variacion((double) actual, anterior);
    }

    private record Contexto(LocalDate inicio, LocalDate fin, DashboardConsulta consulta) {}
}
