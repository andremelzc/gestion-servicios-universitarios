package edu.universidad.servicios.usuario.dto;

import java.time.Instant;

/** Estado de la sesión de un usuario para el administrador (activa=false y resto null si no hay). */
public record SesionAdminResponse(boolean activa, Instant inicio, Instant ultimoMovimiento, String navegador) {
    public static SesionAdminResponse sinSesion() {
        return new SesionAdminResponse(false, null, null, null);
    }
}
