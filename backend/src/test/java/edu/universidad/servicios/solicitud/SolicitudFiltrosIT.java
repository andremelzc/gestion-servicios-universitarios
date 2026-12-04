package edu.universidad.servicios.solicitud;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.universidad.servicios.auth.security.JwtService;
import edu.universidad.servicios.auth.sesion.SesionService;
import edu.universidad.servicios.config.AbstractIntegrationTest;
import edu.universidad.servicios.config.TokenTestSupport;
import edu.universidad.servicios.usuario.repository.UsuarioRepository;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Filtros de mis-solicitudes y bandeja (#420/#421) contra MySQL real: rangos de fecha en hora de
 * Lima, SLA/porVencer, búsqueda unificada y alcance por rol.
 */
@TestPropertySource(properties = "spring.flyway.enabled=true")
@Sql({
    "/datasets/dashboard-http-cleanup.sql",
    "/datasets/dashboard-150.sql",
    "/datasets/dashboard-http.sql",
})
@Sql(
    scripts = "/datasets/dashboard-http-cleanup.sql",
    executionPhase = Sql.ExecutionPhase.AFTER_TEST_METHOD
)
class SolicitudFiltrosIT extends AbstractIntegrationTest {

    private static final String ACTIVAS = "('REGISTRADA','EN_EVALUACION','ASIGNADA','EN_ATENCION')";

    @Autowired private MockMvc mvc;
    @Autowired private JwtService jwt;
    @Autowired private SesionService sesiones;
    @Autowired private UsuarioRepository usuarios;
    @Autowired private JdbcTemplate jdbc;
    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void bandejaRangosDeFechaSeInterpretanEnHoraDeLimaParaCadaCampo() throws Exception {
        String admin = token("QA06-ADMIN@universidad.test");
        // 2030-01-02 02:00Z = 2030-01-01 21:00 Lima
        jdbc.update("UPDATE solicitudes SET fecha_registro='2030-01-02 02:00:00', fecha_resolucion='2030-01-02 02:00:00', fecha_cierre='2030-01-02 02:00:00', fecha_limite_sla='2030-01-02 02:00:00' WHERE codigo='DASH-01-0100'");

        for (String[] par : new String[][] {
            {"desde", "hasta"}, {"resueltaDesde", "resueltaHasta"},
            {"cerradaDesde", "cerradaHasta"}, {"limiteDesde", "limiteHasta"}}) {
            assertThat(total(admin, par[0] + "=2030-01-01&" + par[1] + "=2030-01-01")).as(par[0] + " dia Lima").isEqualTo(1);
            assertThat(total(admin, par[0] + "=2030-01-02&" + par[1] + "=2030-01-02")).as(par[0] + " dia siguiente").isZero();
        }
        // solo con un extremo
        assertThat(total(admin, "desde=2030-01-01")).isEqualTo(1);
        assertThat(total(admin, "hasta=2029-12-31")).isEqualTo(149);
        // combinación
        assertThat(total(admin, "desde=2030-01-01&hasta=2030-01-01&estado=CERRADA")).isEqualTo(1);
        assertThat(total(admin, "desde=2030-01-01&hasta=2030-01-01&estado=REGISTRADA")).isZero();
        assertThat(codigoHttp(admin, "desde=2030-01-02&hasta=2030-01-01")).isEqualTo(400);
        assertThat(codigoHttp(admin, "limiteDesde=2030-01-02&limiteHasta=2030-01-01")).isEqualTo(400);
        assertThat(codigoHttp(admin, "desde=2030-01-01T00:00:00")).isEqualTo(400);
    }

    @Test
    void porVencerUsaUmbralDe4HorasYExponeElCampoEnCadaItem() throws Exception {
        String admin = token("QA06-ADMIN@universidad.test");
        // por vencer: no atendidas con límite en 2 h; fuera: +6 h, ya vencida, resuelta con límite en 2 h
        jdbc.update("UPDATE solicitudes SET fecha_limite_sla=DATE_ADD(UTC_TIMESTAMP(), INTERVAL 2 HOUR) WHERE codigo IN ('DASH-01-0001','DASH-01-0002','DASH-01-0039')");
        jdbc.update("UPDATE solicitudes SET fecha_limite_sla=DATE_ADD(UTC_TIMESTAMP(), INTERVAL 6 HOUR) WHERE codigo='DASH-01-0003'");
        jdbc.update("UPDATE solicitudes SET fecha_limite_sla=DATE_ADD(UTC_TIMESTAMP(), INTERVAL 2 HOUR) WHERE codigo='DASH-01-0060'");

        JsonNode r = bandeja(admin, "porVencer=true&size=50");
        assertThat(r.path("totalElements").asInt()).isEqualTo(3);
        assertThat(codigos(r)).containsExactlyInAnyOrder("DASH-01-0001", "DASH-01-0002", "DASH-01-0039");
        for (JsonNode item : r.path("content")) {
            assertThat(item.path("porVencer").asBoolean()).isTrue();
            assertThat(item.path("vencida").asBoolean()).isFalse();
        }
        // vencidas excluye las por vencer
        JsonNode vencidas = bandeja(admin, "vencidas=true&size=100");
        assertThat(codigos(vencidas)).doesNotContain("DASH-01-0001", "DASH-01-0002", "DASH-01-0003", "DASH-01-0039");
        // sin filtro, el campo viene calculado en cada item
        JsonNode todas = bandeja(admin, "q=DASH-01-0003");
        assertThat(todas.path("content").get(0).path("porVencer").asBoolean()).isFalse();
        JsonNode una = bandeja(admin, "q=DASH-01-0001");
        assertThat(una.path("content").get(0).path("porVencer").asBoolean()).isTrue();
        // se combina con alcance de rol: técnico solo ve las suyas
        String tecnico = token("QA06-TEC@universidad.test");
        assertThat(codigos(bandeja(tecnico, "porVencer=true"))).containsExactly("DASH-01-0039");
    }

    @Test
    void busquedaUnificaCodigoTituloDescripcionYDatosDelSolicitanteEnBandeja() throws Exception {
        String admin = token("QA06-ADMIN@universidad.test");
        String supTi = token("QA06-SUP-TI@universidad.test");
        int est1 = jdbc.queryForObject("SELECT COUNT(*) FROM solicitudes s JOIN usuarios u ON u.id=s.id_usuario_solicitante WHERE s.codigo LIKE 'DASH-01-%' AND u.codigo_institucional='DASH01-EST-001'", Integer.class);

        assertThat(total(admin, "q=DASH01-EST-001")).isEqualTo(est1);
        assertThat(total(admin, "q=dash01-est-001")).isEqualTo(est1);
        assertThat(total(admin, "q=Estudiante 1")).isEqualTo(est1);
        assertThat(total(admin, "q=Dataset")).isEqualTo(150);
        assertThat(total(admin, "q=Registro determin")).isEqualTo(150); // descripción
        assertThat(total(admin, "q=dashboard 007")).isEqualTo(1); // título
        assertThat(total(admin, "q=DASH-01-0150")).isEqualTo(1); // código
        // alcance: supervisor TI solo ve su área aunque el texto coincida con todo
        assertThat(total(supTi, "q=Dataset")).isEqualTo(75);
    }

    @Test
    void misSolicitudesFiltraPorFechaCategoriaPrioridadYOrdena() throws Exception {
        String estudiante = token("dash01.estudiante1@universidad.test");
        int total = jdbc.queryForObject("SELECT COUNT(*) FROM solicitudes s JOIN usuarios u ON u.id=s.id_usuario_solicitante WHERE s.codigo LIKE 'DASH-01-%' AND u.correo='dash01.estudiante1@universidad.test'", Integer.class);
        int baja = jdbc.queryForObject("SELECT id FROM prioridades WHERE nivel='BAJA'", Integer.class);
        int cat = jdbc.queryForObject("SELECT id FROM categorias WHERE nombre='Electricidad'", Integer.class);
        int esperadaMixta = jdbc.queryForObject("SELECT COUNT(*) FROM solicitudes s JOIN usuarios u ON u.id=s.id_usuario_solicitante WHERE s.codigo LIKE 'DASH-01-%' AND u.correo='dash01.estudiante1@universidad.test' AND s.id_prioridad=? AND s.id_categoria=?", Integer.class, baja, cat);
        int esperadaPrio = jdbc.queryForObject("SELECT COUNT(*) FROM solicitudes s JOIN usuarios u ON u.id=s.id_usuario_solicitante WHERE s.codigo LIKE 'DASH-01-%' AND u.correo='dash01.estudiante1@universidad.test' AND s.id_prioridad=?", Integer.class, baja);

        assertThat(totalMis(estudiante, "")).isEqualTo(total);
        assertThat(totalMis(estudiante, "idPrioridad=" + baja)).isEqualTo(esperadaPrio);
        assertThat(totalMis(estudiante, "idPrioridad=" + baja + "&idCategoria=" + cat)).isEqualTo(esperadaMixta);

        // fecha en hora de Lima: 21:00 Lima del 2030-01-01
        String propia = jdbc.queryForObject("SELECT s.codigo FROM solicitudes s JOIN usuarios u ON u.id=s.id_usuario_solicitante WHERE s.codigo LIKE 'DASH-01-%' AND u.correo='dash01.estudiante1@universidad.test' ORDER BY s.codigo LIMIT 1", String.class);
        jdbc.update("UPDATE solicitudes SET fecha_registro='2030-01-02 02:00:00' WHERE codigo=?", propia);
        assertThat(totalMis(estudiante, "desde=2030-01-01&hasta=2030-01-01")).isEqualTo(1);
        assertThat(totalMis(estudiante, "desde=2030-01-02&hasta=2030-01-02")).isZero();

        // ajeno: nunca ve solicitudes de otro estudiante
        String otro = token("dash01.estudiante2@universidad.test");
        JsonNode r = getMis(otro, "size=100");
        assertThat(r.path("totalElements").asInt() + totalMis(estudiante, "")).isEqualTo(150);

        // orden por código ascendente (lista blanca)
        List<String> codigos = codigos(getMis(estudiante, "sort=codigo,asc&size=100"));
        assertThat(codigos).isSorted();
        assertThat(mvc.perform(get("/api/v1/solicitudes/mis-solicitudes").param("sort", "passwordHash,asc")
            .header("Authorization", "Bearer " + estudiante)).andReturn().getResponse().getStatus()).isEqualTo(400);
        assertThat(mvc.perform(get("/api/v1/solicitudes/mis-solicitudes").param("desde", "2030-01-02").param("hasta", "2030-01-01")
            .header("Authorization", "Bearer " + estudiante)).andReturn().getResponse().getStatus()).isEqualTo(400);
        // mis-solicitudes no usa la búsqueda por solicitante, pero sí código/título/descripción
        assertThat(totalMis(estudiante, "q=Registro determin")).isEqualTo(total);
    }

    private String token(String correo) {
        return TokenTestSupport.token(jwt, sesiones, usuarios.findByCorreo(correo).orElseThrow());
    }

    private JsonNode bandeja(String token, String query) throws Exception {
        String body = mvc.perform(get("/api/v1/solicitudes?" + query)
                .header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return mapper.readTree(body);
    }

    private int codigoHttp(String token, String query) throws Exception {
        return mvc.perform(get("/api/v1/solicitudes?" + query).header("Authorization", "Bearer " + token))
            .andReturn().getResponse().getStatus();
    }

    private int total(String token, String query) throws Exception {
        return bandeja(token, query).path("totalElements").asInt();
    }

    private JsonNode getMis(String token, String query) throws Exception {
        String body = mvc.perform(get("/api/v1/solicitudes/mis-solicitudes?" + query)
                .header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return mapper.readTree(body);
    }

    private int totalMis(String token, String query) throws Exception {
        return getMis(token, query).path("totalElements").asInt();
    }

    private List<String> codigos(JsonNode page) {
        List<String> r = new ArrayList<>();
        page.path("content").forEach(i -> r.add(i.path("codigo").asText()));
        return r;
    }
}
