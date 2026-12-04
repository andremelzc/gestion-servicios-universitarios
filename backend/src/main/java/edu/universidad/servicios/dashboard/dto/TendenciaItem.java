package edu.universidad.servicios.dashboard.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import java.time.LocalDate;

/** Punto de la serie de tendencia: inicio del bucket (día de Lima) y solicitudes registradas. */
public record TendenciaItem(@JsonFormat(shape = JsonFormat.Shape.STRING, pattern = "yyyy-MM-dd") LocalDate inicio, long valor) {}
