package edu.universidad.servicios.auth.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.stereotype.Component;

/**
 * 401 en formato RFC 7807 para peticiones sin token, con token inválido o vencido, o con
 * una sesión cerrada. Si el filtro JWT dejó un código de sesión en la petición
 * ({@code sesion-expirada}, {@code sesion-revocada}) se incluye en la respuesta.
 */
@Component
@RequiredArgsConstructor
public class RestAuthenticationEntryPoint implements AuthenticationEntryPoint {

    /** Atributo de la petición con el código de error de sesión que fijó el filtro JWT. */
    public static final String ATRIBUTO_CODIGO_SESION = "gu.sesion.codigo";

    private final ProblemaSeguridad problema;

    @Override
    public void commence(HttpServletRequest request, HttpServletResponse response,
                         AuthenticationException authException) throws IOException {
        Object codigo = request.getAttribute(ATRIBUTO_CODIGO_SESION);
        if (codigo instanceof String c) {
            problema.escribir(response, HttpStatus.UNAUTHORIZED, "Sesión no válida",
                    CodigosSesion.detalle(c), c, c);
            return;
        }
        problema.escribir(response, HttpStatus.UNAUTHORIZED, "No Autenticado",
                "No está autenticado o sus credenciales son inválidas.", "unauthorized", null);
    }
}
