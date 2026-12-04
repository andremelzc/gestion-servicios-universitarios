import { act, render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CLAVE_AVISO_SESION,
  AVISO_SESION_INACTIVIDAD,
  consumirAvisoSesion,
} from '../../../services/apiClient.js';
import { server } from '../../../test/server.js';
import { AuthProvider, STORAGE_KEY } from '../AuthContext.jsx';
import { CLAVE_ACTIVIDAD, RENOVAR_MS } from '../useInactividad.js';
import AvisoInactividad from './AvisoInactividad.jsx';

const MIN = 60_000;
const USUARIO = { id: 7, nombre: 'Juan', apellido: 'Pérez', rol: 'ESTUDIANTE' };

// Solo se simulan reloj e intervalos: MSW y Testing Library siguen con temporizadores reales.
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ token: 'jwt', usuario: USUARIO }));
  vi.useFakeTimers({
    toFake: ['Date', 'setInterval', 'clearInterval'],
    now: Date.parse('2026-12-04T12:00:00Z'),
  });
});

afterEach(() => vi.useRealTimers());

function renderizar() {
  return render(
    <MemoryRouter initialEntries={['/mis-solicitudes']}>
      <AuthProvider>
        <Routes>
          <Route path="/mis-solicitudes" element={<AvisoInactividad />} />
          <Route path="/login" element={<p>Pantalla de login</p>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

const avanzar = (ms) => act(() => vi.advanceTimersByTime(ms));

describe('AvisoInactividad (ADR-016 §4 · #430)', () => {
  it('no avisa antes de los 28 min', async () => {
    renderizar();
    await avanzar(28 * MIN - 2000);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('a los 28 min sin actividad abre un aviso accesible con "Seguir conectado"', async () => {
    renderizar();
    await avanzar(28 * MIN + 1000);

    const dialogo = screen.getByRole('alertdialog', { name: 'Tu sesión está por cerrarse' });
    expect(dialogo).toHaveAccessibleDescription(/se cerrará en 2 min/);
    expect(screen.getByRole('button', { name: 'Seguir conectado' })).toHaveFocus();
  });

  it('la actividad (teclado, clic, movimiento) retrasa el aviso', async () => {
    renderizar();
    await avanzar(20 * MIN);
    await act(async () => {
      window.dispatchEvent(new Event('keydown'));
    });
    await avanzar(20 * MIN);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

    await avanzar(9 * MIN);
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('la actividad con el aviso abierto no lo descarta', async () => {
    renderizar();
    await avanzar(28 * MIN + 1000);
    await act(async () => {
      window.dispatchEvent(new Event('mousemove'));
    });
    await avanzar(2000);
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('"Seguir conectado" pide GET /auth/me y cierra el aviso', async () => {
    let pedidos = 0;
    server.use(
      http.get('*/api/v1/auth/me', ({ request }) => {
        expect(request.headers.get('Authorization')).toBe('Bearer jwt');
        pedidos += 1;
        return HttpResponse.json(USUARIO);
      }),
    );
    renderizar();
    await avanzar(28 * MIN + 1000);

    // userEvent usa temporizadores: con Date/intervalos simulados basta `fireEvent`-like click real.
    const boton = screen.getByRole('button', { name: 'Seguir conectado' });
    await act(async () => boton.click());
    await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(pedidos).toBe(1);

    // El plazo se reinicia: otros 28 min hasta el siguiente aviso.
    await avanzar(27 * MIN);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    await avanzar(2 * MIN);
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('si la renovación falla (red) el aviso sigue y muestra el error', async () => {
    server.use(http.get('*/api/v1/auth/me', () => HttpResponse.error()));
    renderizar();
    await avanzar(28 * MIN + 1000);

    await act(async () => screen.getByRole('button', { name: 'Seguir conectado' }).click());

    expect(
      await screen.findByText('No se pudo renovar la sesión. Inténtalo de nuevo.'),
    ).toBeVisible();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('a los 30 min cierra la sesión y va a /login con el aviso de inactividad', async () => {
    renderizar();
    await avanzar(30 * MIN + 1000);

    expect(screen.getByText('Pantalla de login')).toBeInTheDocument();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(sessionStorage.getItem(CLAVE_AVISO_SESION)).toBe('sesion-expirada');
    expect(consumirAvisoSesion()).toBe(AVISO_SESION_INACTIVIDAD);
  });

  it('la actividad de otra pestaña (clave compartida) evita el aviso', async () => {
    renderizar();
    await avanzar(25 * MIN);
    localStorage.setItem(CLAVE_ACTIVIDAD, String(Date.now()));
    await avanzar(10 * MIN);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('con actividad renueva el movimiento en el servidor cada 5 min, sin aviso visible', async () => {
    let pedidos = 0;
    server.use(
      http.get('*/api/v1/auth/me', () => {
        pedidos += 1;
        return HttpResponse.json(USUARIO);
      }),
    );
    renderizar();
    await avanzar(1000);
    await act(async () => {
      window.dispatchEvent(new Event('click'));
    });
    await avanzar(RENOVAR_MS + 2000);
    await vi.waitFor(() => expect(pedidos).toBe(1));
  });
});
