package edu.universidad.servicios.auth.sesion;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.universidad.servicios.auth.security.JwtService;
import edu.universidad.servicios.config.AbstractIntegrationTest;
import edu.universidad.servicios.config.SesionesTestSupport;
import edu.universidad.servicios.usuario.domain.Usuario;
import edu.universidad.servicios.usuario.repository.RolRepository;
import edu.universidad.servicios.usuario.repository.UsuarioRepository;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Sesión única por cuenta (ADR-016, #422) contra MySQL real. */
@org.springframework.test.context.TestPropertySource(properties = "spring.flyway.enabled=true")
class SesionUnicaIT extends AbstractIntegrationTest {

    private static final String SONDA = "/api/v1/categorias";

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired UsuarioRepository usuarios;
    @Autowired RolRepository roles;
    @Autowired PasswordEncoder encoder;
    @Autowired JdbcTemplate jdbc;
    @Autowired JwtService jwt;

    SesionesTestSupport s;

    @BeforeEach
    void preparar() {
        s = new SesionesTestSupport(mvc, mapper, usuarios, roles, encoder, jdbc);
    }

    @AfterEach
    void limpiar() {
        s.limpiar();
    }

    private void assertSonda(String token, int estado, String codigo) throws Exception {
        var r = mvc.perform(get(SONDA).header("Authorization", "Bearer " + token)).andExpect(status().is(estado));
        if (codigo != null) {
            r.andExpect(jsonPath("$.codigo").value(codigo));
        }
    }

    @Test
    @DisplayName("Dos dispositivos: el segundo login recibe 409 sesion-activa sin token")
    void dosDispositivosBloquea() throws Exception {
        Usuario u = s.crearUsuario("ESTUDIANTE");
        String t1 = s.token(u, "dispositivo-A1");

        mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .header("User-Agent", SesionesTestSupport.UA_FIREFOX_LINUX)
                        .content("{\"correo\":\"" + u.getCorreo() + "\",\"password\":\"" + SesionesTestSupport.PASSWORD
                                + "\",\"idDispositivo\":\"dispositivo-B2\"}"))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith("application/problem+json"))
                .andExpect(jsonPath("$.codigo").value("sesion-activa"))
                .andExpect(jsonPath("$.type", endsWith("/errors/sesion-activa")))
                .andExpect(jsonPath("$.inicioSesion", notNullValue()))
                .andExpect(jsonPath("$.navegador").value("Chrome en Windows"))
                .andExpect(jsonPath("$.traceId", notNullValue()))
                .andExpect(jsonPath("$.token").doesNotExist());

        assertThat(s.sesionesVivas(u)).isEqualTo(1);
        assertSonda(t1, 200, null);
    }

    @Test
    @DisplayName("Mismo idDispositivo reemplaza su sesión anterior (motivo reemplazada)")
    void mismoDispositivoReemplaza() throws Exception {
        Usuario u = s.crearUsuario("ESTUDIANTE");
        String t1 = s.token(u, "dispositivo-A1");
        String t2 = s.token(u, "dispositivo-A1");

        assertSonda(t1, 401, "sesion-revocada");
        assertSonda(t2, 200, null);
        assertThat(s.motivo(t1, jwt)).isEqualTo("reemplazada");
        assertThat(s.sesionesVivas(u)).isEqualTo(1);
    }

    @Test
    @DisplayName("Sin idDispositivo se trata como dispositivo nuevo")
    void sinIdDispositivoEsNuevo() throws Exception {
        Usuario u = s.crearUsuario("ESTUDIANTE");
        assertThat(s.login(u, null, null).getResponse().getStatus()).isEqualTo(200);

        MvcResult r = s.login(u, null, null);

        assertThat(r.getResponse().getStatus()).isEqualTo(409);
        assertThat(r.getResponse().getContentAsString()).contains("navegador desconocido");
    }

    @Test
    @DisplayName("idDispositivo fuera de 8-64 caracteres da 400")
    void idDispositivoInvalido() throws Exception {
        Usuario u = s.crearUsuario("ESTUDIANTE");
        assertThat(s.login(u, "corto", null).getResponse().getStatus()).isEqualTo(400);
        assertThat(s.login(u, "x".repeat(65), null).getResponse().getStatus()).isEqualTo(400);
        assertThat(s.sesionesVivas(u)).isZero();
    }

    @Test
    @DisplayName("Inactividad de 30 min: la petición recibe 401 sesion-expirada y el login vuelve a poder entrar")
    void inactividadExpiraLaSesion() throws Exception {
        Usuario u = s.crearUsuario("ESTUDIANTE");
        String t1 = s.token(u, "dispositivo-A1");

        s.envejecer(u, 31, 31);
        assertSonda(t1, 401, "sesion-expirada");
        assertThat(s.motivo(t1, jwt)).isEqualTo("expirada");
        assertSonda(t1, 401, "sesion-expirada");

        String t2 = s.token(u, "dispositivo-B2");
        assertSonda(t2, 200, null);
    }

    @Test
    @DisplayName("Un login libera una sesión huérfana con más de 30 min sin movimiento")
    void loginLiberaSesionHuerfana() throws Exception {
        Usuario u = s.crearUsuario("ESTUDIANTE");
        String t1 = s.token(u, "dispositivo-A1");
        s.envejecer(u, 31, 31);

        String t2 = s.token(u, "dispositivo-B2");

        assertThat(s.motivo(t1, jwt)).isEqualTo("expirada");
        assertSonda(t2, 200, null);
        assertSonda(t1, 401, "sesion-expirada");
    }

    @Test
    @DisplayName("Tope absoluto de 8 h aunque haya actividad reciente")
    void topeAbsolutoDeOchoHoras() throws Exception {
        Usuario u = s.crearUsuario("ESTUDIANTE");
        String t1 = s.token(u, "dispositivo-A1");

        s.envejecer(u, 0, 8 * 60 + 1);

        assertSonda(t1, 401, "sesion-expirada");
    }

    @Test
    @DisplayName("El último movimiento se actualiza como máximo una vez por minuto")
    void ultimoMovimientoMaximoUnaVezPorMinuto() throws Exception {
        Usuario u = s.crearUsuario("ESTUDIANTE");
        String t1 = s.token(u, "dispositivo-A1");
        LocalDateTime inicial = ultimoMovimiento(u);

        assertSonda(t1, 200, null);
        assertThat(ultimoMovimiento(u)).isEqualTo(inicial);

        s.envejecer(u, 2, 2);
        LocalDateTime envejecido = ultimoMovimiento(u);
        assertSonda(t1, 200, null);
        assertThat(ultimoMovimiento(u)).isAfter(envejecido.plusMinutes(1));
    }

    private LocalDateTime ultimoMovimiento(Usuario u) {
        return jdbc.queryForObject("select ultimo_movimiento from sesiones_usuario where id_usuario = ? and revocada_en is null",
                LocalDateTime.class, u.getId());
    }

    @Test
    @DisplayName("GET /auth/me devuelve el perfil y renueva la sesión: 29 min sigue viva, 31 min da 401 sesion-expirada")
    void meRenuevaLaSesion() throws Exception {
        Usuario u = s.crearUsuario("TECNICO");
        String t1 = s.token(u, "dispositivo-A1");

        s.envejecer(u, 29, 0);
        LocalDateTime envejecido = ultimoMovimiento(u);
        mvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + t1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(u.getId()))
                .andExpect(jsonPath("$.correo").value(u.getCorreo()))
                .andExpect(jsonPath("$.rol").value("TECNICO"))
                .andExpect(jsonPath("$.nombre").value("Sesion"))
                .andExpect(jsonPath("$.apellido").value("TECNICO"));
        assertThat(ultimoMovimiento(u)).isAfter(envejecido.plusMinutes(28));

        // sin la renovación anterior ya habrían pasado 58 min
        s.envejecer(u, 29, 0);
        mvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + t1)).andExpect(status().isOk());

        s.envejecer(u, 31, 0);
        mvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + t1))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.codigo").value("sesion-expirada"));
    }

    @Test
    @DisplayName("GET /auth/me sin token da 401")
    void meSinTokenEs401() throws Exception {
        mvc.perform(get("/api/v1/auth/me")).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Logout: 204 y el token deja de servir al instante; luego otro dispositivo puede entrar")
    void logoutInvalidaElToken() throws Exception {
        Usuario u = s.crearUsuario("ESTUDIANTE");
        String t1 = s.token(u, "dispositivo-A1");

        mvc.perform(post("/api/v1/auth/logout").header("Authorization", "Bearer " + t1))
                .andExpect(status().isNoContent());

        assertSonda(t1, 401, "sesion-revocada");
        assertThat(s.motivo(t1, jwt)).isEqualTo("logout");
        assertSonda(s.token(u, "dispositivo-B2"), 200, null);
    }

    @Test
    @DisplayName("Logout sin token da 401")
    void logoutSinTokenEs401() throws Exception {
        mvc.perform(post("/api/v1/auth/logout")).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Cambiar la contraseña revoca la sesión")
    void cambioDePasswordInvalidaElToken() throws Exception {
        Usuario u = s.crearUsuario("ESTUDIANTE");
        String t1 = s.token(u, "dispositivo-A1");

        mvc.perform(put("/api/v1/auth/cambiar-password").header("Authorization", "Bearer " + t1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"passwordActual\":\"" + SesionesTestSupport.PASSWORD
                                + "\",\"nuevaPassword\":\"OtraPassword456!\"}"))
                .andExpect(status().isNoContent());

        assertSonda(t1, 401, "sesion-revocada");
        assertThat(s.motivo(t1, jwt)).isEqualTo("cambio-password");
    }

    @Test
    @DisplayName("Desactivar al usuario revoca su sesión y su token deja de servir")
    void desactivacionInvalidaElToken() throws Exception {
        Usuario admin = s.crearUsuario("ADMIN");
        Usuario u = s.crearUsuario("ESTUDIANTE");
        String t1 = s.token(u, "dispositivo-A1");
        String tAdmin = s.token(admin, "dispositivo-AD");

        mvc.perform(delete("/api/v1/admin/usuarios/" + u.getId()).header("Authorization", "Bearer " + tAdmin))
                .andExpect(status().isNoContent());

        assertSonda(t1, 401, null);
        assertThat(s.motivo(t1, jwt)).isEqualTo("desactivacion");
        assertThat(s.sesionesVivas(u)).isZero();
    }

    @Test
    @DisplayName("Carrera: dos logins simultáneos de dispositivos distintos dejan una sola sesión viva")
    void carreraDeLogins() throws Exception {
        Usuario u = s.crearUsuario("ESTUDIANTE");
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            CountDownLatch salida = new CountDownLatch(1);
            List<Future<Integer>> resultados = List.of("dispositivo-A1", "dispositivo-B2").stream()
                    .map(d -> pool.submit(() -> {
                        salida.await();
                        return s.login(u, d, SesionesTestSupport.UA_CHROME_WINDOWS).getResponse().getStatus();
                    })).toList();
            salida.countDown();
            int a = resultados.get(0).get();
            int b = resultados.get(1).get();

            assertThat(List.of(a, b)).containsExactlyInAnyOrder(200, 409);
            assertThat(s.sesionesVivas(u)).isEqualTo(1);
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    @DisplayName("El registro público también crea la sesión única")
    void registroCreaSesion() throws Exception {
        String sufijo = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        String correo = "reg." + sufijo + "@universidad.edu";
        mvc.perform(post("/api/v1/auth/registro").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"codigoInstitucional\":\"R" + sufijo + "\",\"nombre\":\"Ana\",\"apellido\":\"Perez\","
                                + "\"correo\":\"" + correo + "\",\"password\":\"Password123!\","
                                + "\"idDispositivo\":\"dispositivo-R1\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token", notNullValue()));
        try {
            Usuario u = usuarios.findByCorreo(correo).orElseThrow();
            assertThat(s.sesionesVivas(u)).isEqualTo(1);

            MvcResult otro = s.login(u, "dispositivo-R2", null);
            assertThat(otro.getResponse().getStatus()).isEqualTo(409);
        } finally {
            usuarios.findByCorreo(correo).ifPresent(u -> {
                jdbc.update("delete from sesiones_usuario where id_usuario = ?", u.getId());
                jdbc.update("delete from usuarios where id = ?", u.getId());
            });
        }
    }

    @Test
    @DisplayName("Los tokens anteriores al despliegue (sin sesión) reciben 401 sesion-revocada")
    void tokenSinSesionEsRevocado() throws Exception {
        Usuario u = s.crearUsuario("ESTUDIANTE");
        String huerfano = jwt.generateToken(u);

        assertSonda(huerfano, 401, "sesion-revocada");
    }
}
