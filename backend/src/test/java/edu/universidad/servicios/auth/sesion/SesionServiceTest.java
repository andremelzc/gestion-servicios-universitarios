package edu.universidad.servicios.auth.sesion;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import edu.universidad.servicios.builder.UsuarioTestBuilder;
import edu.universidad.servicios.usuario.domain.Usuario;
import edu.universidad.servicios.usuario.repository.UsuarioRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;

@ExtendWith(MockitoExtension.class)
class SesionServiceTest {

    private static final Instant AHORA = Instant.parse("2026-12-04T15:00:00Z");
    private static final LocalDateTime T0 = LocalDateTime.ofInstant(AHORA, ZoneOffset.UTC);
    private static final DatosCliente CLIENTE = new DatosCliente(
            "Mozilla/5.0 (Windows NT 10.0) Chrome/120.0 Safari/537.36", "10.0.0.1");

    @Mock SesionUsuarioRepository sesiones;
    @Mock UsuarioRepository usuarios;

    SesionService servicio;
    Usuario usuario;

    @BeforeEach
    void setUp() {
        servicio = new SesionService(sesiones, usuarios, Clock.fixed(AHORA, ZoneOffset.UTC), 30, 480, 60);
        usuario = UsuarioTestBuilder.unUsuario().conId(7L).build();
    }

    private SesionUsuario viva(String dispositivo, LocalDateTime creada, LocalDateTime movimiento) {
        SesionUsuario s = new SesionUsuario();
        s.setId(99L);
        s.setIdUsuario(7L);
        s.setJti("jti-previo");
        s.setIdDispositivo(dispositivo);
        s.setNavegador("Firefox en Linux");
        s.setFechaCreacion(creada);
        s.setUltimoMovimiento(movimiento);
        return s;
    }

    @Test
    void sinSesionPreviaCreaLaNueva() {
        when(sesiones.findByIdUsuarioAndRevocadaEnIsNull(7L)).thenReturn(Optional.empty());

        String jti = servicio.iniciar(usuario, "dispositivo-A1", CLIENTE);

        ArgumentCaptor<SesionUsuario> c = ArgumentCaptor.forClass(SesionUsuario.class);
        verify(sesiones).saveAndFlush(c.capture());
        assertThat(c.getValue().getJti()).isEqualTo(jti);
        assertThat(c.getValue().getIdDispositivo()).isEqualTo("dispositivo-A1");
        assertThat(c.getValue().getNavegador()).isEqualTo("Chrome en Windows");
        assertThat(c.getValue().getIp()).isEqualTo("10.0.0.1");
        assertThat(c.getValue().getFechaCreacion()).isEqualTo(T0);
        assertThat(c.getValue().getRevocadaEn()).isNull();
    }

    @Test
    void mismoDispositivoReemplazaLaAnterior() {
        when(sesiones.findByIdUsuarioAndRevocadaEnIsNull(7L))
                .thenReturn(Optional.of(viva("dispositivo-A1", T0.minusMinutes(5), T0.minusMinutes(1))));

        servicio.iniciar(usuario, "dispositivo-A1", CLIENTE);

        verify(sesiones).revocar(99L, T0, "reemplazada", null);
        verify(sesiones).saveAndFlush(any(SesionUsuario.class));
    }

    @Test
    void otroDispositivoConSesionVivaLanza409SinCrear() {
        when(sesiones.findByIdUsuarioAndRevocadaEnIsNull(7L))
                .thenReturn(Optional.of(viva("dispositivo-A1", T0.minusMinutes(5), T0.minusMinutes(1))));

        assertThatThrownBy(() -> servicio.iniciar(usuario, "dispositivo-B2", CLIENTE))
                .isInstanceOfSatisfying(SesionActivaException.class, e -> {
                    assertThat(e.getNavegador()).isEqualTo("Firefox en Linux");
                    assertThat(e.getInicioSesion()).isEqualTo(T0.minusMinutes(5).toInstant(ZoneOffset.UTC));
                });
        verify(sesiones, never()).saveAndFlush(any());
        verify(sesiones, never()).revocar(anyLong(), any(), any(), any());
    }

    @Test
    void sinIdDispositivoSeTrataComoNuevo() {
        when(sesiones.findByIdUsuarioAndRevocadaEnIsNull(7L))
                .thenReturn(Optional.of(viva("dispositivo-A1", T0.minusMinutes(5), T0.minusMinutes(1))));

        assertThatThrownBy(() -> servicio.iniciar(usuario, null, CLIENTE)).isInstanceOf(SesionActivaException.class);
    }

    @Test
    void sesionInactivaSeLiberaComoExpirada() {
        when(sesiones.findByIdUsuarioAndRevocadaEnIsNull(7L))
                .thenReturn(Optional.of(viva("dispositivo-A1", T0.minusMinutes(60), T0.minusMinutes(31))));

        servicio.iniciar(usuario, "dispositivo-B2", CLIENTE);

        verify(sesiones).revocar(99L, T0, "expirada", null);
        verify(sesiones).saveAndFlush(any(SesionUsuario.class));
    }

    @Test
    void sesionQuePasoElTopeDeOchoHorasSeLibera() {
        when(sesiones.findByIdUsuarioAndRevocadaEnIsNull(7L))
                .thenReturn(Optional.of(viva("dispositivo-A1", T0.minusHours(9), T0.minusMinutes(1))));

        servicio.iniciar(usuario, "dispositivo-B2", CLIENTE);

        verify(sesiones).revocar(99L, T0, "expirada", null);
    }

    @Test
    void violacionDeLaRestriccionUnicaSeConvierteEn409() {
        when(sesiones.findByIdUsuarioAndRevocadaEnIsNull(7L)).thenReturn(Optional.empty());
        when(sesiones.saveAndFlush(any(SesionUsuario.class))).thenThrow(new DataIntegrityViolationException("uq_sesiones_viva"));

        assertThatThrownBy(() -> servicio.iniciar(usuario, "dispositivo-A1", CLIENTE))
                .isInstanceOf(SesionActivaException.class);
    }

    @Test
    void validarJtiDesconocidoOMissingEsRevocada() {
        when(sesiones.findByJti("x")).thenReturn(Optional.empty());

        assertThat(servicio.validar("x")).isEqualTo(EstadoSesion.REVOCADA);
        assertThat(servicio.validar(null)).isEqualTo(EstadoSesion.REVOCADA);
    }

    @Test
    void validarSesionRevocadaDevuelveRevocadaOExpiradaSegunMotivo() {
        SesionUsuario s = viva("d", T0.minusMinutes(5), T0.minusMinutes(1));
        s.setRevocadaEn(T0.minusSeconds(10));
        s.setMotivoRevocacion("logout");
        when(sesiones.findByJti("jti-previo")).thenReturn(Optional.of(s));
        assertThat(servicio.validar("jti-previo")).isEqualTo(EstadoSesion.REVOCADA);

        s.setMotivoRevocacion("expirada");
        assertThat(servicio.validar("jti-previo")).isEqualTo(EstadoSesion.EXPIRADA);
    }

    @Test
    void validarInactivaLaMarcaExpirada() {
        when(sesiones.findByJti("jti-previo"))
                .thenReturn(Optional.of(viva("d", T0.minusHours(1), T0.minusMinutes(31))));
        when(sesiones.revocar(99L, T0, "expirada", null)).thenReturn(1);

        assertThat(servicio.validar("jti-previo")).isEqualTo(EstadoSesion.EXPIRADA);
        verify(sesiones, never()).actualizarMovimiento(anyLong(), any());
    }

    @Test
    void validarActualizaElMovimientoComoMaximoUnaVezPorMinuto() {
        when(sesiones.findByJti("jti-previo"))
                .thenReturn(Optional.of(viva("d", T0.minusMinutes(10), T0.minusSeconds(30))));
        assertThat(servicio.validar("jti-previo")).isEqualTo(EstadoSesion.VALIDA);
        verify(sesiones, never()).actualizarMovimiento(anyLong(), any());

        when(sesiones.findByJti("jti-previo"))
                .thenReturn(Optional.of(viva("d", T0.minusMinutes(10), T0.minusSeconds(61))));
        assertThat(servicio.validar("jti-previo")).isEqualTo(EstadoSesion.VALIDA);
        verify(sesiones).actualizarMovimiento(99L, T0);
    }

    @Test
    void revocarPorJtiUsaElMotivo() {
        when(sesiones.findByJti("jti-previo")).thenReturn(Optional.of(viva("d", T0, T0)));
        when(sesiones.revocar(eq(99L), eq(T0), eq("logout"), any())).thenReturn(1);

        assertThat(servicio.revocar("jti-previo", "logout")).isTrue();
    }

    @Test
    void revocarDeUsuarioInformaSiHabiaSesion() {
        when(sesiones.revocarVigenteDeUsuario(7L, T0, "cierre-forzado", 1L)).thenReturn(1);
        when(sesiones.revocarVigenteDeUsuario(8L, T0, "cierre-forzado", 1L)).thenReturn(0);

        assertThat(servicio.revocarDeUsuario(7L, "cierre-forzado", 1L)).isTrue();
        assertThat(servicio.revocarDeUsuario(8L, "cierre-forzado", 1L)).isFalse();
    }
}
