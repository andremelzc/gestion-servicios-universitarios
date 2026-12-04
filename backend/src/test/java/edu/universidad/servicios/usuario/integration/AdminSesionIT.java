package edu.universidad.servicios.usuario.integration;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.universidad.servicios.auth.security.JwtService;
import edu.universidad.servicios.config.AbstractIntegrationTest;
import edu.universidad.servicios.config.SesionesTestSupport;
import edu.universidad.servicios.usuario.domain.Usuario;
import edu.universidad.servicios.usuario.repository.RolRepository;
import edu.universidad.servicios.usuario.repository.UsuarioRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Consulta y cierre forzado de la sesión de un usuario por un administrador (#423). */
@org.springframework.test.context.TestPropertySource(properties = "spring.flyway.enabled=true")
class AdminSesionIT extends AbstractIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired UsuarioRepository usuarios;
    @Autowired RolRepository roles;
    @Autowired PasswordEncoder encoder;
    @Autowired JdbcTemplate jdbc;
    @Autowired JwtService jwt;

    SesionesTestSupport s;
    Usuario admin;
    String tAdmin;

    @BeforeEach
    void preparar() throws Exception {
        s = new SesionesTestSupport(mvc, mapper, usuarios, roles, encoder, jdbc);
        admin = s.crearUsuario("ADMIN");
        tAdmin = s.token(admin, "dispositivo-AD");
    }

    @AfterEach
    void limpiar() {
        s.limpiar();
    }

    private String bearer(String t) {
        return "Bearer " + t;
    }

    @Test
    @DisplayName("GET sesión sin sesión: activa=false y el resto null")
    void sinSesion() throws Exception {
        Usuario u = s.crearUsuario("ESTUDIANTE");

        mvc.perform(get("/api/v1/admin/usuarios/" + u.getId() + "/sesion").header("Authorization", bearer(tAdmin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activa").value(false))
                .andExpect(jsonPath("$.inicio").doesNotExist())
                .andExpect(jsonPath("$.ultimoMovimiento").doesNotExist())
                .andExpect(jsonPath("$.navegador").doesNotExist());
    }

    @Test
    @DisplayName("GET sesión con sesión viva devuelve inicio, último movimiento y navegador")
    void conSesion() throws Exception {
        Usuario u = s.crearUsuario("ESTUDIANTE");
        s.token(u, "dispositivo-A1");

        mvc.perform(get("/api/v1/admin/usuarios/" + u.getId() + "/sesion").header("Authorization", bearer(tAdmin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activa").value(true))
                .andExpect(jsonPath("$.inicio", notNullValue()))
                .andExpect(jsonPath("$.ultimoMovimiento", notNullValue()))
                .andExpect(jsonPath("$.navegador").value("Chrome en Windows"));
    }

    @Test
    @DisplayName("GET sesión de una sesión vencida por inactividad devuelve activa=false")
    void sesionVencidaNoEstaActiva() throws Exception {
        Usuario u = s.crearUsuario("ESTUDIANTE");
        s.token(u, "dispositivo-A1");
        s.envejecer(u, 31, 31);

        mvc.perform(get("/api/v1/admin/usuarios/" + u.getId() + "/sesion").header("Authorization", bearer(tAdmin)))
                .andExpect(jsonPath("$.activa").value(false));
    }

    @Test
    @DisplayName("DELETE sesión: 204, motivo cierre-forzado, revocada_por = admin y el siguiente request del usuario da 401 sesion-revocada")
    void cierreForzado() throws Exception {
        Usuario u = s.crearUsuario("TECNICO");
        String t1 = s.token(u, "dispositivo-A1");

        mvc.perform(delete("/api/v1/admin/usuarios/" + u.getId() + "/sesion").header("Authorization", bearer(tAdmin)))
                .andExpect(status().isNoContent());

        mvc.perform(get("/api/v1/categorias").header("Authorization", bearer(t1)))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith("application/problem+json"))
                .andExpect(jsonPath("$.codigo").value("sesion-revocada"))
                .andExpect(jsonPath("$.type", endsWith("/errors/sesion-revocada")));
        assertThat(s.motivo(t1, jwt)).isEqualTo("cierre-forzado");
        assertThat(jdbc.queryForObject("select revocada_por from sesiones_usuario where jti = ?", Long.class,
                jwt.extractJti(t1))).isEqualTo(admin.getId());
        assertThat(s.token(u, "dispositivo-B2")).isNotBlank();
    }

    @Test
    @DisplayName("DELETE sesión: 404 si el usuario no existe y 409 si no tiene sesión activa")
    void errores() throws Exception {
        Usuario u = s.crearUsuario("ESTUDIANTE");

        mvc.perform(delete("/api/v1/admin/usuarios/" + u.getId() + "/sesion").header("Authorization", bearer(tAdmin)))
                .andExpect(status().isConflict());
        mvc.perform(delete("/api/v1/admin/usuarios/999999999/sesion").header("Authorization", bearer(tAdmin)))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/admin/usuarios/999999999/sesion").header("Authorization", bearer(tAdmin)))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("La lista de usuarios incluye sesionActiva")
    void listaConSesionActiva() throws Exception {
        Usuario conSesion = s.crearUsuario("ESTUDIANTE");
        Usuario sinSesion = s.crearUsuario("ESTUDIANTE");
        s.token(conSesion, "dispositivo-A1");

        mvc.perform(get("/api/v1/admin/usuarios").param("size", "100").header("Authorization", bearer(tAdmin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[?(@.id==" + conSesion.getId() + ")].sesionActiva").value(true))
                .andExpect(jsonPath("$.content[?(@.id==" + sinSesion.getId() + ")].sesionActiva").value(false));
    }

    @ParameterizedTest(name = "{0} no puede consultar ni cerrar sesiones (403)")
    @ValueSource(strings = {"ESTUDIANTE", "SUPERVISOR", "TECNICO"})
    void otrosRolesReciben403(String rol) throws Exception {
        Usuario actor = s.crearUsuario(rol);
        String t = s.token(actor, "dispositivo-X1");
        Usuario objetivo = s.crearUsuario("ESTUDIANTE");
        s.token(objetivo, "dispositivo-A1");

        mvc.perform(get("/api/v1/admin/usuarios/" + objetivo.getId() + "/sesion").header("Authorization", bearer(t)))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/api/v1/admin/usuarios/" + objetivo.getId() + "/sesion").header("Authorization", bearer(t)))
                .andExpect(status().isForbidden());
        assertThat(s.sesionesVivas(objetivo)).isEqualTo(1);
    }
}
