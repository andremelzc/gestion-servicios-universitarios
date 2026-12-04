package edu.universidad.servicios.auth.security;

/** Códigos de error de la sesión única (ADR-016) y su texto para el usuario. */
public final class CodigosSesion {

    public static final String ACTIVA = "sesion-activa";
    public static final String EXPIRADA = "sesion-expirada";
    public static final String REVOCADA = "sesion-revocada";

    private CodigosSesion() {
    }

    /** Texto del 409 {@code sesion-activa}: cuándo y desde qué navegador se inició la otra sesión. */
    public static String detalleActiva(java.time.Instant inicio, String navegador) {
        java.time.Duration d = java.time.Duration.between(inicio, java.time.Instant.now());
        long min = Math.max(0, d.toMinutes());
        String hace = min < 1 ? "menos de un minuto"
                : min < 60 ? min + " min"
                : d.toHours() < 48 ? d.toHours() + " h" : d.toDays() + " días";
        return "Tu cuenta ya tiene una sesión activa en otro dispositivo (iniciada hace " + hace
                + " en " + navegador + "). Ciérrala allí o pide a un administrador que la cierre.";
    }

    public static String detalle(String codigo) {
        return switch (codigo) {
            case EXPIRADA -> "Tu sesión se cerró por inactividad. Inicia sesión de nuevo.";
            case REVOCADA -> "Tu sesión se cerró. Inicia sesión de nuevo.";
            default -> "No está autenticado o sus credenciales son inválidas.";
        };
    }
}
