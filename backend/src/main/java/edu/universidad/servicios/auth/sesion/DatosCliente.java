package edu.universidad.servicios.auth.sesion;

import jakarta.servlet.http.HttpServletRequest;

/** Datos del cliente que inicia sesión (cabecera User-Agent e IP remota). */
public record DatosCliente(String userAgent, String ip) {

    public static DatosCliente de(HttpServletRequest request) {
        return new DatosCliente(request.getHeader("User-Agent"), request.getRemoteAddr());
    }

    public static DatosCliente vacio() {
        return new DatosCliente(null, null);
    }
}
