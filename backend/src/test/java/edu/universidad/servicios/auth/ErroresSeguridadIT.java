package edu.universidad.servicios.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.universidad.servicios.auth.security.JwtService;
import edu.universidad.servicios.config.AbstractIntegrationTest;
import edu.universidad.servicios.config.SesionesTestSupport;
import edu.universidad.servicios.usuario.domain.Usuario;
import edu.universidad.servicios.usuario.repository.RolRepository;
import edu.universidad.servicios.usuario.repository.UsuarioRepository;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Respuestas de error de seguridad y de enrutado en RFC 7807 (#418). */
@org.springframework.test.context.TestPropertySource(properties = "spring.flyway.enabled=true")
class ErroresSeguridadIT extends AbstractIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired UsuarioRepository usuarios;
    @Autowired RolRepository roles;
    @Autowired PasswordEncoder encoder;
    @Autowired JdbcTemplate jdbc;
    @Autowired JwtService jwt;
    @Value("${app.jwt.secret}") String secreto;

    SesionesTestSupport s;

    @BeforeEach
    void preparar() {
        s = new SesionesTestSupport(mvc, mapper, usuarios, roles, encoder, jdbc);
    }

    @AfterEach
    void limpiar() {
        s.limpiar();
    }

    @Test
    @DisplayName("Sin token: 401 problem+json con traceId")
    void sinTokenEs401() throws Exception {
        mvc.perform(get("/api/v1/categorias"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith("application/problem+json"))
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.type", endsWith("/errors/unauthorized")))
                .andExpect(jsonPath("$.traceId", notNullValue()));
    }

    @Test
    @DisplayName("Token mal firmado: 401")
    void tokenMalFirmadoEs401() throws Exception {
        Usuario u = s.crearUsuario("ESTUDIANTE");
        String falso = Jwts.builder().subject(u.getCorreo()).id("jti-falso")
                .expiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(Keys.hmacShaKeyFor("otro-secreto-distinto-de-al-menos-32-bytes".getBytes(StandardCharsets.UTF_8)))
                .compact();

        mvc.perform(get("/api/v1/categorias").header("Authorization", "Bearer " + falso))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith("application/problem+json"));
        mvc.perform(get("/api/v1/categorias").header("Authorization", "Bearer no.es.un.jwt"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Token vencido: 401")
    void tokenVencidoEs401() throws Exception {
        Usuario u = s.crearUsuario("ESTUDIANTE");
        String vencido = Jwts.builder().subject(u.getCorreo()).id("jti-vencido")
                .issuedAt(new Date(System.currentTimeMillis() - 120_000))
                .expiration(new Date(System.currentTimeMillis() - 60_000))
                .signWith(Keys.hmacShaKeyFor(secreto.getBytes(StandardCharsets.UTF_8)))
                .compact();

        mvc.perform(get("/api/v1/categorias").header("Authorization", "Bearer " + vencido))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith("application/problem+json"));
    }

    @Test
    @DisplayName("ESTUDIANTE en /api/v1/admin/**: 403 problem+json")
    void estudianteEnAdminEs403() throws Exception {
        Usuario u = s.crearUsuario("ESTUDIANTE");
        String t = s.token(u, "dispositivo-E1");

        mvc.perform(get("/api/v1/admin/usuarios").header("Authorization", "Bearer " + t))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith("application/problem+json"))
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.traceId", notNullValue()));
    }

    @Test
    @DisplayName("Ruta inexistente: 404 y método no soportado: 405 (no 500)")
    void rutaInexistenteYMetodoNoSoportado() throws Exception {
        Usuario u = s.crearUsuario("ESTUDIANTE");
        String t = s.token(u, "dispositivo-E1");

        mvc.perform(get("/api/v1/no-existe").header("Authorization", "Bearer " + t))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith("application/problem+json"));
        mvc.perform(patch("/api/v1/categorias").header("Authorization", "Bearer " + t))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(content().contentTypeCompatibleWith("application/problem+json"));
    }
}
