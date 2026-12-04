package edu.universidad.servicios.auth.sesion;

import java.time.Instant;

/** El usuario ya tiene una sesión viva en otro dispositivo (409, código {@code sesion-activa}). */
public class SesionActivaException extends RuntimeException {

    private final Instant inicioSesion;
    private final String navegador;

    public SesionActivaException(Instant inicioSesion, String navegador) {
        super("Tu cuenta ya tiene una sesión activa en otro dispositivo.");
        this.inicioSesion = inicioSesion;
        this.navegador = navegador;
    }

    public Instant getInicioSesion() {
        return inicioSesion;
    }

    public String getNavegador() {
        return navegador;
    }
}
