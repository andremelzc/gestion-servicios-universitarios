package edu.universidad.servicios.auth.sesion;

/** Deriva un texto legible ("Chrome en Windows") de la cabecera User-Agent. */
public final class NavegadorLegible {

    public static final String DESCONOCIDO = "navegador desconocido";

    private NavegadorLegible() {
    }

    public static String de(String userAgent) {
        if (userAgent == null || userAgent.isBlank()) {
            return DESCONOCIDO;
        }
        String navegador = navegador(userAgent);
        if (navegador == null) {
            return DESCONOCIDO;
        }
        String so = sistema(userAgent);
        return so == null ? navegador : navegador + " en " + so;
    }

    private static String navegador(String ua) {
        if (ua.contains("Edg/") || ua.contains("Edge/") || ua.contains("EdgA/") || ua.contains("EdgiOS/")) {
            return "Edge";
        }
        if (ua.contains("OPR/") || ua.contains("Opera")) {
            return "Opera";
        }
        if (ua.contains("Firefox/") || ua.contains("FxiOS/")) {
            return "Firefox";
        }
        if (ua.contains("Chrome/") || ua.contains("CriOS/")) {
            return "Chrome";
        }
        if (ua.contains("Safari/")) {
            return "Safari";
        }
        return null;
    }

    private static String sistema(String ua) {
        if (ua.contains("Windows")) {
            return "Windows";
        }
        if (ua.contains("Android")) {
            return "Android";
        }
        if (ua.contains("iPhone") || ua.contains("iPad") || ua.contains("iPod")) {
            return "iOS";
        }
        if (ua.contains("Mac OS X") || ua.contains("Macintosh")) {
            return "macOS";
        }
        if (ua.contains("CrOS")) {
            return "ChromeOS";
        }
        if (ua.contains("Linux")) {
            return "Linux";
        }
        return null;
    }
}
