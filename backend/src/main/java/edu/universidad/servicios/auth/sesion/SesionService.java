package edu.universidad.servicios.auth.sesion;

import edu.universidad.servicios.usuario.domain.Usuario;
import edu.universidad.servicios.usuario.repository.UsuarioRepository;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.HashSet;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Sesión única por cuenta (ADR-016). El {@code jti} del JWT identifica la sesión; la base de
 * datos impide dos sesiones vivas del mismo usuario (columna generada {@code sesion_viva}).
 * Los eventos se registran con el {@code traceId} y sin token ni contraseña.
 */
@Slf4j
@Service
public class SesionService {

    private final SesionUsuarioRepository sesiones;
    private final UsuarioRepository usuarios;
    private final Clock clock;
    private final Duration inactividad;
    private final Duration tope;
    private final Duration actualizacionMinima;

    public SesionService(SesionUsuarioRepository sesiones, UsuarioRepository usuarios, Clock clock,
                         @Value("${app.sesion.inactividad-minutos:30}") long inactividadMinutos,
                         @Value("${app.sesion.tope-minutos:480}") long topeMinutos,
                         @Value("${app.sesion.actualizacion-minima-segundos:60}") long actualizacionSegundos) {
        this.sesiones = sesiones;
        this.usuarios = usuarios;
        this.clock = clock;
        this.inactividad = Duration.ofMinutes(inactividadMinutos);
        this.tope = Duration.ofMinutes(topeMinutos);
        this.actualizacionMinima = Duration.ofSeconds(actualizacionSegundos);
    }

    /**
     * Crea la sesión del usuario y devuelve su {@code jti}.
     *
     * @throws SesionActivaException si hay otra sesión viva de otro dispositivo
     */
    @Transactional
    public String iniciar(Usuario usuario, String idDispositivo, DatosCliente cliente) {
        // Serializa los inicios de sesión del mismo usuario; la restricción única es la red de seguridad.
        usuarios.findByIdForUpdate(usuario.getId());
        LocalDateTime ahora = ahora();
        String navegador = NavegadorLegible.de(cliente.userAgent());
        boolean conDispositivo = idDispositivo != null && !idDispositivo.isBlank();
        String dispositivo = conDispositivo ? idDispositivo : "anonimo-" + UUID.randomUUID();

        Optional<SesionUsuario> viva = sesiones.findByIdUsuarioAndRevocadaEnIsNull(usuario.getId());
        if (viva.isPresent()) {
            SesionUsuario previa = viva.get();
            if (vencida(previa, ahora)) {
                sesiones.revocar(previa.getId(), ahora, MotivosRevocacion.EXPIRADA, null);
                evento("expiracion", usuario.getId(), "al iniciar otra sesión");
            } else if (conDispositivo && dispositivo.equals(previa.getIdDispositivo())) {
                sesiones.revocar(previa.getId(), ahora, MotivosRevocacion.REEMPLAZADA, null);
                evento("reemplazo", usuario.getId(), "mismo dispositivo");
            } else {
                evento("bloqueo", usuario.getId(), "sesión viva en otro dispositivo");
                throw new SesionActivaException(aInstante(previa.getFechaCreacion()), previa.getNavegador());
            }
        }

        SesionUsuario nueva = new SesionUsuario();
        nueva.setIdUsuario(usuario.getId());
        nueva.setJti(UUID.randomUUID().toString());
        nueva.setIdDispositivo(dispositivo);
        nueva.setNavegador(navegador);
        nueva.setIp(cliente.ip());
        nueva.setFechaCreacion(ahora);
        nueva.setUltimoMovimiento(ahora);
        try {
            sesiones.saveAndFlush(nueva);
        } catch (DataIntegrityViolationException e) {
            evento("bloqueo", usuario.getId(), "carrera entre inicios de sesión");
            throw new SesionActivaException(aInstante(ahora), NavegadorLegible.DESCONOCIDO);
        }
        evento("login", usuario.getId(), "navegador=" + navegador);
        return nueva.getJti();
    }

    /** Valida la sesión de un token y registra su actividad (como máximo una vez por minuto). */
    @Transactional
    public EstadoSesion validar(String jti) {
        if (jti == null) {
            return EstadoSesion.REVOCADA;
        }
        Optional<SesionUsuario> encontrada = sesiones.findByJti(jti);
        if (encontrada.isEmpty()) {
            return EstadoSesion.REVOCADA;
        }
        SesionUsuario sesion = encontrada.get();
        if (sesion.getRevocadaEn() != null) {
            return MotivosRevocacion.EXPIRADA.equals(sesion.getMotivoRevocacion())
                    ? EstadoSesion.EXPIRADA : EstadoSesion.REVOCADA;
        }
        LocalDateTime ahora = ahora();
        if (vencida(sesion, ahora)) {
            if (sesiones.revocar(sesion.getId(), ahora, MotivosRevocacion.EXPIRADA, null) > 0) {
                evento("expiracion", sesion.getIdUsuario(), "inactividad o tope absoluto");
            }
            return EstadoSesion.EXPIRADA;
        }
        if (Duration.between(sesion.getUltimoMovimiento(), ahora).compareTo(actualizacionMinima) >= 0) {
            sesiones.actualizarMovimiento(sesion.getId(), ahora);
        }
        return EstadoSesion.VALIDA;
    }

    /** Revoca la sesión identificada por el {@code jti} (logout). */
    @Transactional
    public boolean revocar(String jti, String motivo) {
        Optional<SesionUsuario> sesion = sesiones.findByJti(jti);
        if (sesion.isEmpty()) {
            return false;
        }
        boolean revocada = sesiones.revocar(sesion.get().getId(), ahora(), motivo, null) > 0;
        if (revocada) {
            evento(motivo, sesion.get().getIdUsuario(), "sesión cerrada");
        }
        return revocada;
    }

    /** Revoca la sesión viva del usuario, si la hay. {@code revocadaPor} puede ser null. */
    @Transactional
    public boolean revocarDeUsuario(Long idUsuario, String motivo, Long revocadaPor) {
        boolean revocada = sesiones.revocarVigenteDeUsuario(idUsuario, ahora(), motivo, revocadaPor) > 0;
        if (revocada) {
            evento(motivo, idUsuario, revocadaPor == null ? "sesión cerrada" : "por usuario " + revocadaPor);
        }
        return revocada;
    }

    /** Sesión viva y vigente del usuario (para el administrador). */
    @Transactional(readOnly = true)
    public Optional<SesionUsuario> vigenteDe(Long idUsuario) {
        LocalDateTime ahora = ahora();
        return sesiones.findVigente(idUsuario, ahora.minus(inactividad), ahora.minus(tope));
    }

    @Transactional(readOnly = true)
    public Set<Long> conSesionVigente(Collection<Long> idsUsuario) {
        if (idsUsuario.isEmpty()) {
            return Set.of();
        }
        LocalDateTime ahora = ahora();
        return new HashSet<>(sesiones.idsConSesionVigente(idsUsuario, ahora.minus(inactividad), ahora.minus(tope)));
    }

    public static Instant aInstante(LocalDateTime utc) {
        return utc == null ? null : utc.toInstant(ZoneOffset.UTC);
    }

    private boolean vencida(SesionUsuario s, LocalDateTime ahora) {
        return !s.getUltimoMovimiento().plus(inactividad).isAfter(ahora)
                || !s.getFechaCreacion().plus(tope).isAfter(ahora);
    }

    private LocalDateTime ahora() {
        return LocalDateTime.now(clock.withZone(ZoneOffset.UTC));
    }

    private void evento(String evento, Long idUsuario, String detalle) {
        log.info("sesion evento={} usuarioId={} detalle={} traceId={}", evento, idUsuario, detalle,
                MDC.get("traceId"));
    }
}
