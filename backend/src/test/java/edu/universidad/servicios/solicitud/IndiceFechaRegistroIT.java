package edu.universidad.servicios.solicitud;

import static org.assertj.core.api.Assertions.assertThat;

import edu.universidad.servicios.config.AbstractIntegrationTest;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.jdbc.Sql;

/** #424: la migración V4 crea el índice y MySQL lo usa para un periodo acotado (~2000 filas). */
@TestPropertySource(properties = "spring.flyway.enabled=true")
@Sql({ "/datasets/dashboard-http-cleanup.sql", "/datasets/dashboard-150.sql" })
@Sql(
	scripts = "/datasets/dashboard-http-cleanup.sql",
	executionPhase = Sql.ExecutionPhase.AFTER_TEST_METHOD
)
class IndiceFechaRegistroIT extends AbstractIntegrationTest {

	private static final String INDICE = "idx_solicitudes_fecha_registro";

	@Autowired
	private JdbcTemplate jdbc;

	@Test
	void migracionCreaIndiceSimpleSobreFechaRegistro() {
		List<String> columnas = jdbc.queryForList(
			"SELECT column_name FROM information_schema.statistics " +
				"WHERE table_schema = DATABASE() AND table_name = 'solicitudes' AND index_name = ? " +
				"ORDER BY seq_in_index",
			String.class,
			INDICE
		);
		assertThat(columnas).containsExactly("fecha_registro");
	}

	@Test
	void explainUsaElIndiceParaUnPeriodoAcotadoConVolumenRazonable() {
		// ~2000 solicitudes repartidas en 400 días (5 por día) a partir de las 150 del dataset
		jdbc.execute(
			"""
			INSERT INTO solicitudes (codigo, id_usuario_solicitante, id_categoria, id_prioridad, titulo,
			    descripcion, ubicacion_campus, ubicacion_ambiente, estado, fecha_registro, fecha_limite_sla)
			WITH RECURSIVE a (i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM a WHERE i < 50),
			     b (j) AS (SELECT 1 UNION ALL SELECT j + 1 FROM b WHERE j < 40),
			     n (i) AS (SELECT (a.i - 1) * 40 + b.j FROM a CROSS JOIN b)
			SELECT CONCAT('DASH-01-V', LPAD(i, 5, '0')),
			       (SELECT id FROM usuarios WHERE codigo_institucional = 'DASH01-EST-001'),
			       (SELECT MIN(id) FROM categorias), (SELECT MIN(id) FROM prioridades),
			       'Volumen', 'Volumen para EXPLAIN', 'Campus', 'Aula', 'REGISTRADA',
			       DATE_SUB('2027-03-01 12:00:00', INTERVAL MOD(i, 400) DAY),
			       DATE_ADD('2027-03-01 12:00:00', INTERVAL 1 DAY)
			FROM n
			"""
		);
		jdbc.execute("ANALYZE TABLE solicitudes");

		List<Map<String, Object>> plan = jdbc.queryForList(
			"EXPLAIN SELECT COUNT(*) FROM solicitudes s JOIN categorias c ON c.id = s.id_categoria " +
				"WHERE s.fecha_registro >= '2027-02-01 05:00:00' AND s.fecha_registro < '2027-02-04 05:00:00'"
		);
		Map<String, Object> filaSolicitudes = plan
			.stream()
			.filter(fila -> "s".equals(fila.get("table")))
			.findFirst()
			.orElseThrow();
		assertThat(String.valueOf(filaSolicitudes.get("possible_keys"))).contains(INDICE);
		assertThat(filaSolicitudes.get("key")).isEqualTo(INDICE);
	}
}
