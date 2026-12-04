package edu.universidad.servicios.auth.security;

import edu.universidad.servicios.auth.sesion.EstadoSesion;
import edu.universidad.servicios.auth.sesion.SesionService;
import edu.universidad.servicios.usuario.domain.Usuario;
import edu.universidad.servicios.usuario.repository.UsuarioRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Slf4j
@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    /** Atributo de la petición con el {@code jti} de la sesión autenticada. */
    public static final String ATRIBUTO_JTI = "gu.sesion.jti";

    private final JwtService jwtService;
    private final UsuarioRepository usuarioRepository;
    private final SesionService sesionService;

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {
        final String authHeader = request.getHeader("Authorization");

        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        final String jwt = authHeader.substring(7);

        try {
            final String correoUsuario = jwtService.extractUsername(jwt);

            if (correoUsuario != null && SecurityContextHolder.getContext().getAuthentication() == null) {
                Usuario usuario = usuarioRepository.findByCorreo(correoUsuario).orElse(null);

                // Usuario desconocido o desactivado: sin autenticar (el entry point responde 401).
                if (usuario != null && Boolean.TRUE.equals(usuario.getActivo())) {
                    UsuarioDetails usuarioDetails = new UsuarioDetails(usuario);

                    if (jwtService.isTokenValid(jwt, usuarioDetails)) {
                        String jti = jwtService.extractJti(jwt);
                        EstadoSesion estado = sesionService.validar(jti);
                        if (estado == EstadoSesion.VALIDA) {
                            UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                                    usuarioDetails,
                                    null,
                                    usuarioDetails.getAuthorities()
                            );
                            authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                            SecurityContextHolder.getContext().setAuthentication(authToken);
                            request.setAttribute(ATRIBUTO_JTI, jti);
                        } else {
                            request.setAttribute(RestAuthenticationEntryPoint.ATRIBUTO_CODIGO_SESION,
                                    estado == EstadoSesion.EXPIRADA ? CodigosSesion.EXPIRADA : CodigosSesion.REVOCADA);
                        }
                    }
                }
            }
        } catch (Exception e) {
            log.warn("Error autenticando token JWT: {}", e.getMessage());
        }

        filterChain.doFilter(request, response);
    }
}
