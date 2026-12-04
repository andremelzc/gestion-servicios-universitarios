package edu.universidad.servicios.solicitud.dto;

import edu.universidad.servicios.solicitud.service.SlaCalculator;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

public record SolicitudResumenResponse(
        Long id,
        String codigo,
        String titulo,
        String categoriaNombre,
        String prioridadNivel,
        String estadoCodigo,
        String estadoNombre,
        String estadoColorHex,
        String tecnicoNombreCompleto,
        LocalDateTime fechaRegistro,
        LocalDateTime fechaLimiteSla,
        Boolean vencida,
        Boolean porVencer
) {
    public SolicitudResumenResponse(
            Long id,
            String codigo,
            String titulo,
            String categoriaNombre,
            String prioridadNivel,
            String estadoCodigo,
            String estadoNombre,
            String estadoColorHex,
            String tecnicoNombreCompleto,
            LocalDateTime fechaRegistro,
            LocalDateTime fechaLimiteSla
    ) {
        this(
                id,
                codigo,
                titulo,
                categoriaNombre,
                prioridadNivel,
                estadoCodigo,
                estadoNombre,
                estadoColorHex,
                tecnicoNombreCompleto,
                fechaRegistro,
                fechaLimiteSla,
                calcularVencida(estadoCodigo, fechaLimiteSla, ahoraUtc()),
                calcularPorVencer(estadoCodigo, fechaLimiteSla, ahoraUtc())
        );
    }

    public static SolicitudResumenResponse de(edu.universidad.servicios.solicitud.domain.Solicitud s) {
        return de(s, Clock.systemUTC());
    }

    public static SolicitudResumenResponse de(edu.universidad.servicios.solicitud.domain.Solicitud s, Clock clock) {
        String tecnico = (s.getTecnicoAsignado() != null)
                ? (s.getTecnicoAsignado().getNombre() + " " + s.getTecnicoAsignado().getApellido()).trim()
                : null;
        LocalDateTime now = LocalDateTime.now(clock != null ? clock : Clock.systemUTC());
        boolean esFinal = s.getEstado() != null && Boolean.TRUE.equals(s.getEstado().getEsFinal());
        boolean vencida = !esFinal && s.getFechaLimiteSla() != null && s.getFechaLimiteSla().isBefore(now);
        String codigoEstado = s.getEstado() != null ? s.getEstado().getCodigo() : null;

        return new SolicitudResumenResponse(
                s.getId(),
                s.getCodigo(),
                s.getTitulo(),
                s.getCategoria() != null ? s.getCategoria().getNombre() : null,
                s.getPrioridad() != null ? s.getPrioridad().getNivel() : null,
                s.getEstado() != null ? s.getEstado().getCodigo() : null,
                s.getEstado() != null ? s.getEstado().getNombreVisible() : null,
                s.getEstado() != null ? s.getEstado().getColorHex() : null,
                tecnico,
                s.getFechaRegistro(),
                s.getFechaLimiteSla(),
                vencida,
                calcularPorVencer(codigoEstado, s.getFechaLimiteSla(), now)
        );
    }

    private static Boolean calcularVencida(String estadoCodigo, LocalDateTime fechaLimiteSla, LocalDateTime now) {
        if (fechaLimiteSla == null) {
            return false;
        }
        boolean finalizado = "RESUELTA".equalsIgnoreCase(estadoCodigo) || "CERRADA".equalsIgnoreCase(estadoCodigo);
        return !finalizado && fechaLimiteSla.isBefore(now);
    }

    /** Por vencer: no atendida, aún no vencida y con el límite SLA dentro del umbral de {@link SlaCalculator#UMBRAL_POR_VENCER}. */
    private static Boolean calcularPorVencer(String estadoCodigo, LocalDateTime fechaLimiteSla, LocalDateTime now) {
        if (fechaLimiteSla == null) {
            return false;
        }
        boolean finalizado = "RESUELTA".equalsIgnoreCase(estadoCodigo) || "CERRADA".equalsIgnoreCase(estadoCodigo);
        return !finalizado
                && !fechaLimiteSla.isBefore(now)
                && !fechaLimiteSla.isAfter(now.plus(SlaCalculator.UMBRAL_POR_VENCER));
    }

    private static LocalDateTime ahoraUtc() {
        return LocalDateTime.now(ZoneOffset.UTC);
    }
}
