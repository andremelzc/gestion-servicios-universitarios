package edu.universidad.servicios.dashboard.controller;

import edu.universidad.servicios.auth.security.UsuarioDetails;
import edu.universidad.servicios.dashboard.dto.KpisResponse;
import edu.universidad.servicios.dashboard.dto.SerieEstadoItem;
import edu.universidad.servicios.dashboard.dto.SerieItem;
import edu.universidad.servicios.dashboard.dto.TendenciaItem;
import edu.universidad.servicios.dashboard.service.DashboardFiltros;
import edu.universidad.servicios.dashboard.service.DashboardService;
import edu.universidad.servicios.solicitud.dto.SolicitudResumenResponse;
import edu.universidad.servicios.usuario.domain.Usuario;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.enums.SecuritySchemeType;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.security.SecurityScheme;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/dashboard")
@PreAuthorize("hasAnyRole('TECNICO', 'SUPERVISOR', 'ADMIN')")
@Tag(
	name = "Dashboard",
	description = "Indicadores operativos según el alcance del usuario autenticado"
)
@SecurityScheme(
	name = "bearerAuth",
	type = SecuritySchemeType.HTTP,
	scheme = "bearer",
	bearerFormat = "JWT"
)
@SecurityRequirement(name = "bearerAuth")
public class DashboardController {

	private final DashboardService dashboardService;

	public DashboardController(DashboardService dashboardService) {
		this.dashboardService = dashboardService;
	}

	@GetMapping("/kpis")
	@Operation(summary = "Obtener indicadores de solicitudes, SLA y tiempo promedio de atención")
	public KpisResponse kpis(
		@Parameter(description = "Día inicial del periodo (fecha de registro), yyyy-MM-dd, hora de Lima, inclusivo. Por defecto hoy - 29 días")
		@RequestParam(required = false) @DateTimeFormat(
			iso = DateTimeFormat.ISO.DATE
		) LocalDate desde,
		@Parameter(description = "Día final del periodo, yyyy-MM-dd, hora de Lima, inclusivo. Por defecto hoy (Lima)")
		@RequestParam(required = false) @DateTimeFormat(
			iso = DateTimeFormat.ISO.DATE
		) LocalDate hasta,
		@Parameter(description = "Área (solo ADMIN; el supervisor queda acotado a la suya)")
		@RequestParam(required = false) Integer idArea,
		@RequestParam(required = false) Integer idCategoria,
		@RequestParam(required = false) Integer idPrioridad,
		@Parameter(description = "Código de estado (REGISTRADA, EN_EVALUACION, ASIGNADA, EN_ATENCION, RESUELTA, CERRADA)")
		@RequestParam(required = false) String estado,
		@Parameter(description = "Técnico asignado; se ignora si quien consulta es técnico (ve solo lo suyo)")
		@RequestParam(required = false) Long idTecnico,
		@Parameter(description = "Solo solicitudes con SLA vencido")
		@RequestParam(required = false) Boolean soloVencidas,
		@Parameter(description = "true agrega anterior (periodo previo de igual duración) y variacion")
		@RequestParam(required = false) Boolean comparar,
		@AuthenticationPrincipal UsuarioDetails principal
	) {
		return dashboardService.kpis(actor(principal), new DashboardFiltros(desde, hasta, idArea, idCategoria, idPrioridad, estado, idTecnico, soloVencidas), Boolean.TRUE.equals(comparar));
	}

	@GetMapping("/por-categoria")
	@Operation(summary = "Distribución de solicitudes por categoría")
	public List<SerieItem> porCategoria(
		@Parameter(description = "Día inicial del periodo (fecha de registro), yyyy-MM-dd, hora de Lima, inclusivo. Por defecto hoy - 29 días")
		@RequestParam(required = false) @DateTimeFormat(
			iso = DateTimeFormat.ISO.DATE
		) LocalDate desde,
		@Parameter(description = "Día final del periodo, yyyy-MM-dd, hora de Lima, inclusivo. Por defecto hoy (Lima)")
		@RequestParam(required = false) @DateTimeFormat(
			iso = DateTimeFormat.ISO.DATE
		) LocalDate hasta,
		@Parameter(description = "Área (solo ADMIN; el supervisor queda acotado a la suya)")
		@RequestParam(required = false) Integer idArea,
		@RequestParam(required = false) Integer idCategoria,
		@RequestParam(required = false) Integer idPrioridad,
		@Parameter(description = "Código de estado (REGISTRADA, EN_EVALUACION, ASIGNADA, EN_ATENCION, RESUELTA, CERRADA)")
		@RequestParam(required = false) String estado,
		@Parameter(description = "Técnico asignado; se ignora si quien consulta es técnico (ve solo lo suyo)")
		@RequestParam(required = false) Long idTecnico,
		@Parameter(description = "Solo solicitudes con SLA vencido")
		@RequestParam(required = false) Boolean soloVencidas,
		@AuthenticationPrincipal UsuarioDetails principal
	) {
		return dashboardService.porCategoria(actor(principal), new DashboardFiltros(desde, hasta, idArea, idCategoria, idPrioridad, estado, idTecnico, soloVencidas));
	}

	@GetMapping("/por-prioridad")
	@Operation(summary = "Distribución de solicitudes por prioridad, incluyendo prioridades sin solicitudes")
	public List<SerieItem> porPrioridad(
		@Parameter(description = "Día inicial del periodo (fecha de registro), yyyy-MM-dd, hora de Lima, inclusivo. Por defecto hoy - 29 días")
		@RequestParam(required = false) @DateTimeFormat(
			iso = DateTimeFormat.ISO.DATE
		) LocalDate desde,
		@Parameter(description = "Día final del periodo, yyyy-MM-dd, hora de Lima, inclusivo. Por defecto hoy (Lima)")
		@RequestParam(required = false) @DateTimeFormat(
			iso = DateTimeFormat.ISO.DATE
		) LocalDate hasta,
		@Parameter(description = "Área (solo ADMIN; el supervisor queda acotado a la suya)")
		@RequestParam(required = false) Integer idArea,
		@RequestParam(required = false) Integer idCategoria,
		@RequestParam(required = false) Integer idPrioridad,
		@Parameter(description = "Código de estado (REGISTRADA, EN_EVALUACION, ASIGNADA, EN_ATENCION, RESUELTA, CERRADA)")
		@RequestParam(required = false) String estado,
		@Parameter(description = "Técnico asignado; se ignora si quien consulta es técnico (ve solo lo suyo)")
		@RequestParam(required = false) Long idTecnico,
		@Parameter(description = "Solo solicitudes con SLA vencido")
		@RequestParam(required = false) Boolean soloVencidas,
		@AuthenticationPrincipal UsuarioDetails principal
	) {
		return dashboardService.porPrioridad(actor(principal), new DashboardFiltros(desde, hasta, idArea, idCategoria, idPrioridad, estado, idTecnico, soloVencidas));
	}

	@GetMapping("/por-estado")
	@Operation(summary = "Distribución de solicitudes por estado y color")
	public List<SerieEstadoItem> porEstado(
		@Parameter(description = "Día inicial del periodo (fecha de registro), yyyy-MM-dd, hora de Lima, inclusivo. Por defecto hoy - 29 días")
		@RequestParam(required = false) @DateTimeFormat(
			iso = DateTimeFormat.ISO.DATE
		) LocalDate desde,
		@Parameter(description = "Día final del periodo, yyyy-MM-dd, hora de Lima, inclusivo. Por defecto hoy (Lima)")
		@RequestParam(required = false) @DateTimeFormat(
			iso = DateTimeFormat.ISO.DATE
		) LocalDate hasta,
		@Parameter(description = "Área (solo ADMIN; el supervisor queda acotado a la suya)")
		@RequestParam(required = false) Integer idArea,
		@RequestParam(required = false) Integer idCategoria,
		@RequestParam(required = false) Integer idPrioridad,
		@Parameter(description = "Código de estado (REGISTRADA, EN_EVALUACION, ASIGNADA, EN_ATENCION, RESUELTA, CERRADA)")
		@RequestParam(required = false) String estado,
		@Parameter(description = "Técnico asignado; se ignora si quien consulta es técnico (ve solo lo suyo)")
		@RequestParam(required = false) Long idTecnico,
		@Parameter(description = "Solo solicitudes con SLA vencido")
		@RequestParam(required = false) Boolean soloVencidas,
		@AuthenticationPrincipal UsuarioDetails principal
	) {
		return dashboardService.porEstado(actor(principal), new DashboardFiltros(desde, hasta, idArea, idCategoria, idPrioridad, estado, idTecnico, soloVencidas));
	}

	@GetMapping("/por-responsable")
	@Operation(summary = "Distribución de solicitudes por técnico asignado")
	public List<SerieItem> porResponsable(
		@Parameter(description = "Día inicial del periodo (fecha de registro), yyyy-MM-dd, hora de Lima, inclusivo. Por defecto hoy - 29 días")
		@RequestParam(required = false) @DateTimeFormat(
			iso = DateTimeFormat.ISO.DATE
		) LocalDate desde,
		@Parameter(description = "Día final del periodo, yyyy-MM-dd, hora de Lima, inclusivo. Por defecto hoy (Lima)")
		@RequestParam(required = false) @DateTimeFormat(
			iso = DateTimeFormat.ISO.DATE
		) LocalDate hasta,
		@Parameter(description = "Área (solo ADMIN; el supervisor queda acotado a la suya)")
		@RequestParam(required = false) Integer idArea,
		@RequestParam(required = false) Integer idCategoria,
		@RequestParam(required = false) Integer idPrioridad,
		@Parameter(description = "Código de estado (REGISTRADA, EN_EVALUACION, ASIGNADA, EN_ATENCION, RESUELTA, CERRADA)")
		@RequestParam(required = false) String estado,
		@Parameter(description = "Técnico asignado; se ignora si quien consulta es técnico (ve solo lo suyo)")
		@RequestParam(required = false) Long idTecnico,
		@Parameter(description = "Solo solicitudes con SLA vencido")
		@RequestParam(required = false) Boolean soloVencidas,
		@AuthenticationPrincipal UsuarioDetails principal
	) {
		return dashboardService.porResponsable(actor(principal), new DashboardFiltros(desde, hasta, idArea, idCategoria, idPrioridad, estado, idTecnico, soloVencidas));
	}

	@GetMapping("/tendencia")
	@Operation(summary = "Solicitudes registradas por día, semana (lunes) o mes en hora de Lima")
	public List<TendenciaItem> tendencia(
		@Parameter(description = "Día inicial del periodo (fecha de registro), yyyy-MM-dd, hora de Lima, inclusivo. Por defecto hoy - 29 días")
		@RequestParam(required = false) @DateTimeFormat(
			iso = DateTimeFormat.ISO.DATE
		) LocalDate desde,
		@Parameter(description = "Día final del periodo, yyyy-MM-dd, hora de Lima, inclusivo. Por defecto hoy (Lima)")
		@RequestParam(required = false) @DateTimeFormat(
			iso = DateTimeFormat.ISO.DATE
		) LocalDate hasta,
		@Parameter(description = "Área (solo ADMIN; el supervisor queda acotado a la suya)")
		@RequestParam(required = false) Integer idArea,
		@RequestParam(required = false) Integer idCategoria,
		@RequestParam(required = false) Integer idPrioridad,
		@Parameter(description = "Código de estado (REGISTRADA, EN_EVALUACION, ASIGNADA, EN_ATENCION, RESUELTA, CERRADA)")
		@RequestParam(required = false) String estado,
		@Parameter(description = "Técnico asignado; se ignora si quien consulta es técnico (ve solo lo suyo)")
		@RequestParam(required = false) Long idTecnico,
		@Parameter(description = "Solo solicitudes con SLA vencido")
		@RequestParam(required = false) Boolean soloVencidas,
		@Parameter(description = "dia (por defecto), semana (empieza el lunes) o mes")
		@RequestParam(required = false) String granularidad,
		@AuthenticationPrincipal UsuarioDetails principal
	) {
		return dashboardService.tendencia(actor(principal), new DashboardFiltros(desde, hasta, idArea, idCategoria, idPrioridad, estado, idTecnico, soloVencidas), granularidad);
	}

	@GetMapping("/vencidas")
	@Operation(summary = "Listar solicitudes con SLA vencido por mayor retraso")
	public Page<SolicitudResumenResponse> vencidas(
		@Parameter(description = "Día inicial del periodo (fecha de registro), yyyy-MM-dd, hora de Lima, inclusivo. Por defecto hoy - 29 días")
		@RequestParam(required = false) @DateTimeFormat(
			iso = DateTimeFormat.ISO.DATE
		) LocalDate desde,
		@Parameter(description = "Día final del periodo, yyyy-MM-dd, hora de Lima, inclusivo. Por defecto hoy (Lima)")
		@RequestParam(required = false) @DateTimeFormat(
			iso = DateTimeFormat.ISO.DATE
		) LocalDate hasta,
		@Parameter(description = "Área (solo ADMIN; el supervisor queda acotado a la suya)")
		@RequestParam(required = false) Integer idArea,
		@RequestParam(required = false) Integer idCategoria,
		@RequestParam(required = false) Integer idPrioridad,
		@Parameter(description = "Código de estado (REGISTRADA, EN_EVALUACION, ASIGNADA, EN_ATENCION, RESUELTA, CERRADA)")
		@RequestParam(required = false) String estado,
		@Parameter(description = "Técnico asignado; se ignora si quien consulta es técnico (ve solo lo suyo)")
		@RequestParam(required = false) Long idTecnico,
		@Parameter(description = "Solo solicitudes con SLA vencido")
		@RequestParam(required = false) Boolean soloVencidas,
		@PageableDefault(size = 20) Pageable pageable,
		@AuthenticationPrincipal UsuarioDetails principal
	) {
		return dashboardService.vencidas(actor(principal), new DashboardFiltros(desde, hasta, idArea, idCategoria, idPrioridad, estado, idTecnico, soloVencidas), pageable);
	}

	private Usuario actor(UsuarioDetails principal) {
		return principal == null ? null : principal.getUsuario();
	}
}
