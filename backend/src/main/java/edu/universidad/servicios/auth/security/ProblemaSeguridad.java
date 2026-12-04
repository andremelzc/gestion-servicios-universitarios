package edu.universidad.servicios.auth.security;

import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.slf4j.MDC;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;

/**
 * Escribe respuestas RFC 7807 desde los filtros de seguridad, que se ejecutan antes de
 * Spring MVC y por eso no pasan por el {@code GlobalExceptionHandler}.
 */
@Component
public class ProblemaSeguridad {

    private static final String BASE_TIPO = "https://api.servicios.edu/errors/";

    public void escribir(HttpServletResponse response, HttpStatus status, String titulo,
                         String detalle, String tipo, String codigo) throws IOException {
        escribir(response, status, titulo, detalle, tipo, codigo, Map.of());
    }

    /**
     * @param extras propiedades adicionales (solo textos o números), p. ej. los datos de la sesión
     *               que bloquea un inicio de sesión.
     */
    public void escribir(HttpServletResponse response, HttpStatus status, String titulo,
                         String detalle, String tipo, String codigo,
                         Map<String, ?> extras) throws IOException {
        Map<String, Object> cuerpo = new LinkedHashMap<>();
        cuerpo.put("type", BASE_TIPO + tipo);
        cuerpo.put("title", titulo);
        cuerpo.put("status", status.value());
        cuerpo.put("detail", detalle);
        if (codigo != null) {
            cuerpo.put("codigo", codigo);
        }
        cuerpo.putAll(extras);
        cuerpo.put("timestamp", Instant.now().toString());
        cuerpo.put("traceId", traceId());

        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write(json(cuerpo));
    }

    /** JSON plano sin depender de un ObjectMapper: el cuerpo solo lleva textos y números. */
    static String json(Map<String, Object> cuerpo) {
        StringBuilder sb = new StringBuilder("{");
        boolean primero = true;
        for (Map.Entry<String, Object> e : cuerpo.entrySet()) {
            if (!primero) {
                sb.append(',');
            }
            primero = false;
            sb.append('"').append(e.getKey()).append("\":");
            if (e.getValue() instanceof Number n) {
                sb.append(n);
            } else {
                sb.append('"').append(escapar(String.valueOf(e.getValue()))).append('"');
            }
        }
        return sb.append('}').toString();
    }

    static String escapar(String texto) {
        StringBuilder sb = new StringBuilder();
        for (char c : texto.toCharArray()) {
            if (c == '"') {
                sb.append("\\\"");
            } else if (c == '\\') {
                sb.append("\\\\");
            } else if (c == '\n') {
                sb.append("\\n");
            } else if (c == '\r') {
                sb.append("\\r");
            } else if (c == '\t') {
                sb.append("\\t");
            } else if (c < 0x20) {
                sb.append(String.format("\\u%04x", (int) c));
            } else {
                sb.append(c);
            }
        }
        return sb.toString();
    }

    private String traceId() {
        String traceId = MDC.get("traceId");
        return (traceId == null || traceId.isBlank()) ? UUID.randomUUID().toString().replace("-", "") : traceId;
    }
}
