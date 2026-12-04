package edu.universidad.servicios.auth.security;

/** Códigos de error de la sesión única (ADR-016) y su texto para el usuario. */
public final class CodigosSesion {

    public static final String ACTIVA = "sesion-activa";
    public static final String EXPIRADA = "sesion-expirada";
    public static final String REVOCADA = "sesion-revocada";

    private CodigosSesion() {
    }

    public static String detalle(String codigo) {
        return switch (codigo) {
            case EXPIRADA -> "Tu sesión se cerró por inactividad. Inicia sesión de nuevo.";
            case REVOCADA -> "Tu sesión se cerró. Inicia sesión de nuevo.";
            default -> "No está autenticado o sus credenciales son inválidas.";
        };
    }
}
