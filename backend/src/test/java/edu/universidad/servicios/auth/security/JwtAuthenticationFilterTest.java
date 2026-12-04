package edu.universidad.servicios.auth.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import edu.universidad.servicios.auth.sesion.EstadoSesion;
import edu.universidad.servicios.auth.sesion.SesionService;
import edu.universidad.servicios.builder.UsuarioTestBuilder;
import edu.universidad.servicios.usuario.domain.Usuario;
import edu.universidad.servicios.usuario.repository.UsuarioRepository;
import jakarta.servlet.FilterChain;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;

class JwtAuthenticationFilterTest {

    JwtService jwt = new JwtService();
    UsuarioRepository usuarios = mock(UsuarioRepository.class);
    SesionService sesiones = mock(SesionService.class);
    FilterChain cadena = mock(FilterChain.class);
    JwtAuthenticationFilter filtro;
    Usuario usuario;
    MockHttpServletRequest request;
    MockHttpServletResponse response;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(jwt, "secretKeyString", "filtro-test-secret-with-at-least-32-bytes!!");
        ReflectionTestUtils.setField(jwt, "jwtExpirationMinutes", 5L);
        jwt.init();
        filtro = new JwtAuthenticationFilter(jwt, usuarios, sesiones);
        usuario = UsuarioTestBuilder.unUsuario().conId(3L).conCorreo("filtro@universidad.edu").build();
        when(usuarios.findByCorreo("filtro@universidad.edu")).thenReturn(Optional.of(usuario));
        request = new MockHttpServletRequest();
        response = new MockHttpServletResponse();
        SecurityContextHolder.clearContext();
    }

    @AfterEach
    void limpiar() {
        SecurityContextHolder.clearContext();
    }

    private void conToken(String jti) {
        request.addHeader("Authorization", "Bearer " + jwt.generateToken(usuario, jti));
    }

    @Test
    void sesionValidaAutenticaYGuardaElJti() throws Exception {
        conToken("jti-ok");
        when(sesiones.validar("jti-ok")).thenReturn(EstadoSesion.VALIDA);

        filtro.doFilter(request, response, cadena);

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNotNull();
        assertThat(request.getAttribute(JwtAuthenticationFilter.ATRIBUTO_JTI)).isEqualTo("jti-ok");
        verify(cadena).doFilter(request, response);
    }

    @Test
    void sesionRevocadaNoAutenticaYMarcaElCodigo() throws Exception {
        conToken("jti-rev");
        when(sesiones.validar("jti-rev")).thenReturn(EstadoSesion.REVOCADA);

        filtro.doFilter(request, response, cadena);

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        assertThat(request.getAttribute(RestAuthenticationEntryPoint.ATRIBUTO_CODIGO_SESION)).isEqualTo("sesion-revocada");
        verify(cadena).doFilter(request, response);
    }

    @Test
    void sesionExpiradaMarcaSesionExpirada() throws Exception {
        conToken("jti-exp");
        when(sesiones.validar("jti-exp")).thenReturn(EstadoSesion.EXPIRADA);

        filtro.doFilter(request, response, cadena);

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        assertThat(request.getAttribute(RestAuthenticationEntryPoint.ATRIBUTO_CODIGO_SESION)).isEqualTo("sesion-expirada");
    }

    @Test
    void usuarioDesactivadoQuedaSinAutenticarSinSendError() throws Exception {
        usuario.setActivo(false);
        conToken("jti-ok");

        filtro.doFilter(request, response, cadena);

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        assertThat(response.getStatus()).isEqualTo(200);
        assertThat(response.isCommitted()).isFalse();
        verify(sesiones, never()).validar("jti-ok");
        verify(cadena).doFilter(request, response);
    }

    @Test
    void tokenInvalidoNoConsultaSesiones() throws Exception {
        request.addHeader("Authorization", "Bearer basura");

        filtro.doFilter(request, response, cadena);

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        verify(sesiones, never()).validar(org.mockito.ArgumentMatchers.any());
        verify(cadena).doFilter(request, response);
    }

    @Test
    void sinCabeceraContinuaSinAutenticar() throws Exception {
        filtro.doFilter(request, response, cadena);

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        verify(cadena).doFilter(request, response);
    }
}
