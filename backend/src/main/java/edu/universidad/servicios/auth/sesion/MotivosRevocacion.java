package edu.universidad.servicios.auth.sesion;

/** Motivos con los que se cierra una sesión (columna {@code motivo_revocacion}). */
public final class MotivosRevocacion {

    public static final String REEMPLAZADA = "reemplazada";
    public static final String EXPIRADA = "expirada";
    public static final String LOGOUT = "logout";
    public static final String CAMBIO_PASSWORD = "cambio-password";
    public static final String DESACTIVACION = "desactivacion";
    public static final String CIERRE_FORZADO = "cierre-forzado";

    private MotivosRevocacion() {
    }
}
