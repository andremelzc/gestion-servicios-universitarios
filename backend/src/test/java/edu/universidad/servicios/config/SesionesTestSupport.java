package edu.universidad.servicios.config;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.universidad.servicios.usuario.domain.Usuario;
import edu.universidad.servicios.usuario.repository.RolRepository;
import edu.universidad.servicios.usuario.repository.UsuarioRepository;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/** Utilidades de las pruebas de sesión única: crear usuarios reales, iniciar sesión por HTTP y limpiar. */
public class SesionesTestSupport {

    public static final String PASSWORD = "Password123!";
    public static final String UA_CHROME_WINDOWS =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
    public static final String UA_FIREFOX_LINUX = "Mozilla/5.0 (X11; Linux x86_64; rv:121.0) Gecko/20100101 Firefox/121.0";

    private final MockMvc mvc;
    private final ObjectMapper mapper;
    private final UsuarioRepository usuarios;
    private final RolRepository roles;
    private final PasswordEncoder encoder;
    private final JdbcTemplate jdbc;
    private final List<Long> creados = new ArrayList<>();

    public SesionesTestSupport(MockMvc mvc, ObjectMapper mapper, UsuarioRepository usuarios, RolRepository roles,
                               PasswordEncoder encoder, JdbcTemplate jdbc) {
        this.mvc = mvc;
        this.mapper = mapper;
        this.usuarios = usuarios;
        this.roles = roles;
        this.encoder = encoder;
        this.jdbc = jdbc;
    }

    /** Crea un usuario activo con contraseña {@link #PASSWORD}. {@code rol} sin prefijo (p. ej. "ADMIN"). */
    public Usuario crearUsuario(String rol) {
        String id = UUID.randomUUID().toString().replace("-", "");
        Usuario u = new Usuario();
        u.setCodigoInstitucional(id.substring(0, 12));
        u.setNombre("Sesion");
        u.setApellido(rol);
        u.setCorreo("ses." + id.substring(0, 12) + "@universidad.edu");
        u.setPasswordHash(encoder.encode(PASSWORD));
        u.setRol(roles.findByNombre("ROLE_" + rol).orElseThrow());
        u.setActivo(true);
        u = usuarios.saveAndFlush(u);
        creados.add(u.getId());
        return u;
    }

    public MvcResult login(Usuario u, String dispositivo, String userAgent) throws Exception {
        Map<String, Object> cuerpo = new java.util.HashMap<>();
        cuerpo.put("correo", u.getCorreo());
        cuerpo.put("password", PASSWORD);
        if (dispositivo != null) {
            cuerpo.put("idDispositivo", dispositivo);
        }
        var req = post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(cuerpo));
        if (userAgent != null) {
            req.header("User-Agent", userAgent);
        }
        return mvc.perform(req).andReturn();
    }

    /** Inicia sesión y devuelve el token; falla si no es 200. */
    public String token(Usuario u, String dispositivo) throws Exception {
        MvcResult r = login(u, dispositivo, UA_CHROME_WINDOWS);
        if (r.getResponse().getStatus() != 200) {
            throw new AssertionError("login esperado 200 y fue " + r.getResponse().getStatus() + ": "
                    + r.getResponse().getContentAsString());
        }
        JsonNode json = mapper.readTree(r.getResponse().getContentAsString());
        return json.get("token").asText();
    }

    public int sesionesVivas(Usuario u) {
        return jdbc.queryForObject("select count(*) from sesiones_usuario where id_usuario = ? and revocada_en is null",
                Integer.class, u.getId());
    }

    public String motivo(String token, edu.universidad.servicios.auth.security.JwtService jwt) {
        return jdbc.queryForObject("select motivo_revocacion from sesiones_usuario where jti = ?", String.class,
                jwt.extractJti(token));
    }

    /** Envejece la sesión: retrocede {@code ultimo_movimiento} y {@code fecha_creacion} los minutos indicados. */
    public void envejecer(Usuario u, int minutosMovimiento, int minutosCreacion) {
        jdbc.update("update sesiones_usuario set ultimo_movimiento = ultimo_movimiento - interval ? minute, "
                + "fecha_creacion = fecha_creacion - interval ? minute where id_usuario = ? and revocada_en is null",
                minutosMovimiento, minutosCreacion, u.getId());
    }

    public void limpiar() {
        for (Long id : creados) {
            jdbc.update("delete from sesiones_usuario where id_usuario = ? or revocada_por = ?", id, id);
            jdbc.update("delete from usuarios where id = ?", id);
        }
        creados.clear();
    }
}
