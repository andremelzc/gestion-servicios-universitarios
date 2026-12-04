package edu.universidad.servicios.auth.service;

import edu.universidad.servicios.auth.dto.AuthResponse;
import edu.universidad.servicios.auth.dto.CambiarPasswordRequest;
import edu.universidad.servicios.auth.dto.LoginRequest;
import edu.universidad.servicios.auth.dto.RegistroRequest;
import edu.universidad.servicios.auth.exception.PasswordActualIncorrectaException;
import edu.universidad.servicios.auth.security.JwtService;
import edu.universidad.servicios.auth.sesion.DatosCliente;
import edu.universidad.servicios.auth.sesion.SesionActivaException;
import edu.universidad.servicios.auth.sesion.SesionService;
import edu.universidad.servicios.builder.UsuarioTestBuilder;
import edu.universidad.servicios.common.exception.RecursoEnConflictoException;
import edu.universidad.servicios.usuario.domain.Rol;
import edu.universidad.servicios.usuario.domain.Usuario;
import edu.universidad.servicios.usuario.repository.RolRepository;
import edu.universidad.servicios.usuario.repository.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UsuarioRepository usuarioRepository;

    @Mock
    private RolRepository rolRepository;

    @Mock
    private JwtService jwtService;

    @Mock
    private AuthenticationManager authenticationManager;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private SesionService sesionService;

    private static final DatosCliente CLIENTE = new DatosCliente("Mozilla/5.0 Chrome/120", "127.0.0.1");

    @InjectMocks
    private AuthService authService;

    private Usuario estudiante;

    @BeforeEach
    void setUp() {
        estudiante = UsuarioTestBuilder.unUsuario().comoEstudiante()
                .conCorreo("estudiante@universidad.edu")
                .build();
    }

    private RegistroRequest crearRegistroRequest(String codigo, String correo) {
        RegistroRequest req = new RegistroRequest();
        req.setCodigoInstitucional(codigo);
        req.setNombre("Juan");
        req.setApellido("Perez");
        req.setCorreo(correo);
        req.setPassword("Password123");
        return req;
    }

    @Test
    @DisplayName("Login exitoso devuelve token y datos del usuario")
    void loginExitoso() {
        LoginRequest request = new LoginRequest("estudiante@universidad.edu", "Password123");

        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenReturn(new UsernamePasswordAuthenticationToken(request.getCorreo(), request.getPassword()));
        when(usuarioRepository.findByCorreo("estudiante@universidad.edu")).thenReturn(Optional.of(estudiante));
        request.setIdDispositivo("dispositivo-12345");
        when(sesionService.iniciar(estudiante, "dispositivo-12345", CLIENTE)).thenReturn("jti-1");
        when(jwtService.generateToken(estudiante, "jti-1")).thenReturn("jwt.token.mock");

        AuthResponse response = authService.login(request, CLIENTE);

        assertNotNull(response);
        assertEquals("jwt.token.mock", response.getToken());
        assertEquals("Bearer", response.getTipo());
        assertEquals("estudiante@universidad.edu", response.getCorreo());
        assertEquals("ESTUDIANTE", response.getRol());
        assertEquals(estudiante.getId(), response.getUsuario().id());
        assertEquals(estudiante.getNombre(), response.getUsuario().nombre());
        assertEquals(estudiante.getApellido(), response.getUsuario().apellido());
        assertEquals("estudiante@universidad.edu", response.getUsuario().correo());
        assertEquals("ESTUDIANTE", response.getUsuario().rol());
        assertNotNull(estudiante.getUltimoAcceso());
        ArgumentCaptor<UsernamePasswordAuthenticationToken> authenticationCaptor =
                ArgumentCaptor.forClass(UsernamePasswordAuthenticationToken.class);
        verify(authenticationManager).authenticate(authenticationCaptor.capture());
        assertEquals("estudiante@universidad.edu", authenticationCaptor.getValue().getPrincipal());
        assertEquals("Password123", authenticationCaptor.getValue().getCredentials());
        verify(usuarioRepository).save(estudiante);
    }

    @Test
    @DisplayName("Login con credenciales incorrectas propaga BadCredentialsException")
    void loginCredencialesIncorrectas() {
        LoginRequest request = new LoginRequest("estudiante@universidad.edu", "WrongPassword");

        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenThrow(new BadCredentialsException("Credenciales incorrectas"));

        assertThrows(BadCredentialsException.class, () -> authService.login(request, CLIENTE));
        verify(sesionService, never()).iniciar(any(), any(), any());
        verify(usuarioRepository, never()).findByCorreo(anyString());
        verify(usuarioRepository, never()).save(any(Usuario.class));
        verify(jwtService, never()).generateToken(any(Usuario.class), anyString());
    }

    @Test
    @DisplayName("Registro exitoso crea usuario con rol estudiante y devuelve token")
    void registroExitoso() {
        RegistroRequest request = crearRegistroRequest("20230001", " Juan.Perez@Universidad.edu ");
        request.setNombre(" Juan ");
        request.setApellido(" Perez ");

        Rol rolEstudiante = new Rol();
        rolEstudiante.setId(4);
        rolEstudiante.setNombre("ROLE_ESTUDIANTE");

        when(usuarioRepository.existsByCorreo("juan.perez@universidad.edu")).thenReturn(false);
        when(usuarioRepository.existsByCodigoInstitucional("20230001")).thenReturn(false);
        when(rolRepository.findByNombre("ROLE_ESTUDIANTE")).thenReturn(Optional.of(rolEstudiante));
        when(passwordEncoder.encode("Password123")).thenReturn("encodedPassword");
        request.setIdDispositivo("dispositivo-12345");
        when(sesionService.iniciar(any(Usuario.class), eq("dispositivo-12345"), eq(CLIENTE))).thenReturn("jti-2");
        when(jwtService.generateToken(any(Usuario.class), eq("jti-2"))).thenReturn("jwt.token.nuevo");

        AuthResponse response = authService.registrar(request, CLIENTE);

        assertNotNull(response);
        assertEquals("jwt.token.nuevo", response.getToken());
        assertEquals("juan.perez@universidad.edu", response.getCorreo());
        assertEquals("ROLE_ESTUDIANTE", response.getRol());
        assertEquals("ESTUDIANTE", response.getUsuario().rol());
        assertEquals("Juan", response.getUsuario().nombre());
        assertEquals("Perez", response.getUsuario().apellido());
        assertEquals("juan.perez@universidad.edu", response.getUsuario().correo());
        ArgumentCaptor<Usuario> usuarioCaptor = ArgumentCaptor.forClass(Usuario.class);
        verify(usuarioRepository).save(usuarioCaptor.capture());
        Usuario usuarioGuardado = usuarioCaptor.getValue();
        assertEquals("20230001", usuarioGuardado.getCodigoInstitucional());
        assertEquals("Juan", usuarioGuardado.getNombre());
        assertEquals("Perez", usuarioGuardado.getApellido());
        assertEquals("juan.perez@universidad.edu", usuarioGuardado.getCorreo());
        assertEquals("encodedPassword", usuarioGuardado.getPasswordHash());
        assertEquals("ROLE_ESTUDIANTE", usuarioGuardado.getRol().getNombre());
        assertTrue(usuarioGuardado.getActivo());
        assertNull(usuarioGuardado.getArea());
        verify(passwordEncoder).encode("Password123");
    }

    @Test
    @DisplayName("Registro con correo existente lanza RecursoEnConflictoException")
    void registroCorreoDuplicado() {
        RegistroRequest request = crearRegistroRequest("20230001", "duplicado@universidad.edu");

        when(usuarioRepository.existsByCorreo("duplicado@universidad.edu")).thenReturn(true);

        assertThrows(RecursoEnConflictoException.class, () -> authService.registrar(request, CLIENTE));
        verify(usuarioRepository, never()).save(any(Usuario.class));
    }

    @Test
    @DisplayName("Registro con código institucional existente lanza RecursoEnConflictoException")
    void registroCodigoDuplicado() {
        RegistroRequest request = crearRegistroRequest("20230001", "nuevo@universidad.edu");

        when(usuarioRepository.existsByCorreo("nuevo@universidad.edu")).thenReturn(false);
        when(usuarioRepository.existsByCodigoInstitucional("20230001")).thenReturn(true);

        assertThrows(RecursoEnConflictoException.class, () -> authService.registrar(request, CLIENTE));
        verify(usuarioRepository, never()).save(any(Usuario.class));
        verify(rolRepository, never()).findByNombre(anyString());
        verify(passwordEncoder, never()).encode(anyString());
    }

    @Test
    @DisplayName("Registro sin rol en base de datos lanza IllegalStateException")
    void registroSinRolEnBD() {
        RegistroRequest request = crearRegistroRequest("20230001", "juan@universidad.edu");

        when(usuarioRepository.existsByCorreo("juan@universidad.edu")).thenReturn(false);
        when(usuarioRepository.existsByCodigoInstitucional("20230001")).thenReturn(false);
        when(rolRepository.findByNombre("ROLE_ESTUDIANTE")).thenReturn(Optional.empty());

        assertThrows(IllegalStateException.class, () -> authService.registrar(request, CLIENTE));
    }

    @Test
    @DisplayName("Cambiar password exitoso actualiza el hash de la contraseña")
    void cambiarPasswordExitoso() {
        CambiarPasswordRequest request = new CambiarPasswordRequest("PasswordActual123", "NuevaPasswordSegura456");

        when(usuarioRepository.findByCorreo("estudiante@universidad.edu")).thenReturn(Optional.of(estudiante));
        when(passwordEncoder.matches("PasswordActual123", estudiante.getPasswordHash())).thenReturn(true);
        when(passwordEncoder.encode("NuevaPasswordSegura456")).thenReturn("nuevoHashEncriptado");

        authService.cambiarPassword("estudiante@universidad.edu", request);

        assertEquals("nuevoHashEncriptado", estudiante.getPasswordHash());
        verify(usuarioRepository).save(estudiante);
        verify(sesionService).revocarDeUsuario(estudiante.getId(), "cambio-password", null);
    }

    @Test
    @DisplayName("Login con otra sesión viva propaga el 409 y no emite token ni toca el último acceso")
    void loginBloqueadoPorSesionActiva() {
        LoginRequest request = new LoginRequest("estudiante@universidad.edu", "Password123");
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenReturn(new UsernamePasswordAuthenticationToken(request.getCorreo(), request.getPassword()));
        when(usuarioRepository.findByCorreo("estudiante@universidad.edu")).thenReturn(Optional.of(estudiante));
        when(sesionService.iniciar(estudiante, null, CLIENTE))
                .thenThrow(new SesionActivaException(java.time.Instant.now(), "Chrome en Windows"));

        assertThrows(SesionActivaException.class, () -> authService.login(request, CLIENTE));

        verify(jwtService, never()).generateToken(any(Usuario.class), anyString());
        verify(usuarioRepository, never()).save(any(Usuario.class));
        assertNull(estudiante.getUltimoAcceso());
    }

    @Test
    @DisplayName("Perfil devuelve el objeto usuario con el rol sin prefijo ROLE_")
    void perfilDeSesion() {
        AuthResponse.UsuarioSesion p = authService.perfil(estudiante);

        assertEquals(estudiante.getId(), p.id());
        assertEquals("estudiante@universidad.edu", p.correo());
        assertEquals("ESTUDIANTE", p.rol());
        assertNull(p.idArea());
    }

    @Test
    @DisplayName("Logout revoca la sesión del jti con motivo logout")
    void logoutRevocaSesion() {
        authService.logout("jti-3");

        verify(sesionService).revocar("jti-3", "logout");
    }

    @Test
    @DisplayName("Cambiar password con contraseña actual incorrecta lanza PasswordActualIncorrectaException")
    void cambiarPasswordActualIncorrecta() {
        CambiarPasswordRequest request = new CambiarPasswordRequest("PasswordErrada123", "NuevaPasswordSegura456");

        when(usuarioRepository.findByCorreo("estudiante@universidad.edu")).thenReturn(Optional.of(estudiante));
        when(passwordEncoder.matches("PasswordErrada123", estudiante.getPasswordHash())).thenReturn(false);

        assertThrows(PasswordActualIncorrectaException.class,
                () -> authService.cambiarPassword("estudiante@universidad.edu", request));

        verify(usuarioRepository, never()).save(any(Usuario.class));
    }

    @Test
    @DisplayName("Cambiar password con usuario inexistente lanza IllegalArgumentException")
    void cambiarPasswordUsuarioInexistente() {
        CambiarPasswordRequest request = new CambiarPasswordRequest("PasswordActual123", "NuevaPasswordSegura456");

        when(usuarioRepository.findByCorreo("noexiste@universidad.edu")).thenReturn(Optional.empty());

        assertThrows(IllegalArgumentException.class,
                () -> authService.cambiarPassword("noexiste@universidad.edu", request));

        verify(usuarioRepository, never()).save(any(Usuario.class));
    }
}
