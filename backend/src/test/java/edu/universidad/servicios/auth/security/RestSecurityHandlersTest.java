package edu.universidad.servicios.auth.security;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;

class RestSecurityHandlersTest {

    private final ProblemaSeguridad problema = new ProblemaSeguridad();
    private final RestAuthenticationEntryPoint entryPoint = new RestAuthenticationEntryPoint(problema);
    private final RestAccessDeniedHandler accessDenied = new RestAccessDeniedHandler(problema);

    @BeforeEach
    void limpiarMdc() {
        MDC.clear();
    }

    @Test
    @DisplayName("[#418] Sin token responde 401 en RFC 7807 con tipo, detalle y traceId")
    void sinTokenResponde401Rfc7807() throws Exception {
        MDC.put("traceId", "abc123");
        MockHttpServletResponse response = new MockHttpServletResponse();

        entryPoint.commence(new MockHttpServletRequest(), response, new BadCredentialsException("x"));

        assertThat(response.getStatus()).isEqualTo(401);
        assertThat(response.getContentType()).startsWith("application/problem+json");
        String cuerpo = response.getContentAsString();
        assertThat(cuerpo)
            .contains("\"type\":\"https://api.servicios.edu/errors/unauthorized\"")
            .contains("\"status\":401")
            .contains("\"detail\":\"No está autenticado o sus credenciales son inválidas.\"")
            .contains("\"traceId\":\"abc123\"")
            .doesNotContain("\"codigo\"");
    }

    @Test
    @DisplayName("[#418] Una sesión cerrada por inactividad responde 401 con código sesion-expirada")
    void sesionExpiradaIncluyeCodigo() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setAttribute(RestAuthenticationEntryPoint.ATRIBUTO_CODIGO_SESION, CodigosSesion.EXPIRADA);
        MockHttpServletResponse response = new MockHttpServletResponse();

        entryPoint.commence(request, response, new BadCredentialsException("x"));

        assertThat(response.getStatus()).isEqualTo(401);
        assertThat(response.getContentAsString())
            .contains("\"codigo\":\"sesion-expirada\"")
            .contains("\"type\":\"https://api.servicios.edu/errors/sesion-expirada\"")
            .contains("inactividad");
    }

    @Test
    @DisplayName("[#418] Un rol insuficiente responde 403 en RFC 7807")
    void accesoDenegadoResponde403Rfc7807() throws Exception {
        MockHttpServletResponse response = new MockHttpServletResponse();

        accessDenied.handle(new MockHttpServletRequest(), response, new AccessDeniedException("x"));

        assertThat(response.getStatus()).isEqualTo(403);
        assertThat(response.getContentType()).startsWith("application/problem+json");
        assertThat(response.getContentAsString())
            .contains("\"type\":\"https://api.servicios.edu/errors/forbidden\"")
            .contains("\"status\":403")
            .contains("\"traceId\":");
    }

    @Test
    @DisplayName("[#418] El JSON escapa comillas, saltos de línea y barras del texto")
    void escapaCaracteresEspeciales() {
        assertThat(ProblemaSeguridad.escapar("a\"b\\c\nd")).isEqualTo("a\\\"b\\\\c\\nd");
    }
}
