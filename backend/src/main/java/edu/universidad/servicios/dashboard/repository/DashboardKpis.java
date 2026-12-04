package edu.universidad.servicios.dashboard.repository;

import java.math.BigDecimal;

/**
 * Agregados del periodo. {@code resueltasEnPeriodo} cuenta por fecha de resolución dentro del
 * periodo y {@code resueltasATiempo} las que cumplieron {@code fecha_resolucion <= fecha_limite_sla}.
 */
public record DashboardKpis(
    long registradas,
    long pendientes,
    long atendidas,
    BigDecimal mttrHoras,
    long vencidas,
    long resueltasEnPeriodo,
    long resueltasATiempo
) {}
