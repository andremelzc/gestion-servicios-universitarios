package edu.universidad.servicios.auth.sesion;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class NavegadorLegibleTest {

    @Test
    void chromeEnWindows() {
        assertThat(NavegadorLegible.de("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36"))
                .isEqualTo("Chrome en Windows");
    }

    @Test
    void edgeNoSeConfundeConChrome() {
        assertThat(NavegadorLegible.de("Mozilla/5.0 (Windows NT 10.0) Chrome/120.0 Safari/537.36 Edg/120.0"))
                .isEqualTo("Edge en Windows");
    }

    @Test
    void firefoxEnLinuxYSafariEnIphone() {
        assertThat(NavegadorLegible.de("Mozilla/5.0 (X11; Linux x86_64; rv:121.0) Gecko/20100101 Firefox/121.0"))
                .isEqualTo("Firefox en Linux");
        assertThat(NavegadorLegible.de("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit Version/17.0 Safari/604.1"))
                .isEqualTo("Safari en iOS");
    }

    @Test
    void androidSeDetectaAntesQueLinux() {
        assertThat(NavegadorLegible.de("Mozilla/5.0 (Linux; Android 14) Chrome/120.0 Mobile Safari/537.36"))
                .isEqualTo("Chrome en Android");
    }

    @Test
    void sinCabeceraOAgenteDesconocido() {
        assertThat(NavegadorLegible.de(null)).isEqualTo("navegador desconocido");
        assertThat(NavegadorLegible.de("  ")).isEqualTo("navegador desconocido");
        assertThat(NavegadorLegible.de("curl/8.0")).isEqualTo("navegador desconocido");
    }
}
