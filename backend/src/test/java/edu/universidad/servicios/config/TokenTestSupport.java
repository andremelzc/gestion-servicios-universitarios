package edu.universidad.servicios.config;

import edu.universidad.servicios.auth.security.JwtService;
import edu.universidad.servicios.auth.sesion.DatosCliente;
import edu.universidad.servicios.auth.sesion.SesionService;
import edu.universidad.servicios.usuario.domain.Usuario;
import java.util.UUID;

/**
 * Emite tokens válidos para las pruebas de integración (ADR-016: el JWT necesita una sesión).
 * Reutiliza la sesión vigente del usuario si la hay, de modo que varios tokens del mismo
 * usuario en una prueba sean el mismo token y no choquen con la sesión única.
 */
public final class TokenTestSupport {

    private TokenTestSupport() {
    }

    public static String token(JwtService jwt, SesionService sesiones, Usuario usuario) {
        String jti = sesiones.vigenteDe(usuario.getId())
                .map(s -> s.getJti())
                .orElseGet(() -> sesiones.iniciar(usuario, "test-" + UUID.randomUUID(),
                        new DatosCliente("Mozilla/5.0 (Windows NT 10.0) Chrome/120.0 Safari/537.36", "127.0.0.1")));
        return jwt.generateToken(usuario, jti);
    }
}
