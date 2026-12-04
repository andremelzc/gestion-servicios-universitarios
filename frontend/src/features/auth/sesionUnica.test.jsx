import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  CLAVE_AVISO_SESION,
  AVISO_SESION_INACTIVIDAD,
  AVISO_SESION_REVOCADA,
} from '../../services/apiClient.js';
import { CLAVE_DISPOSITIVO, obtenerIdDispositivo } from '../../services/dispositivo.js';
import { server } from '../../test/server.js';
import ProtectedRoute from '../../components/layout/ProtectedRoute.jsx';
import { AuthProvider, STORAGE_KEY, useAuth } from './AuthContext.jsx';
import LoginPage from './pages/LoginPage.jsx';

const USUARIO = { id: 7, nombre: 'Juan', apellido: 'Pérez', rol: 'ESTUDIANTE', idArea: null };
const RESPUESTA_OK = { token: 'jwt-de-prueba', tipo: 'Bearer', expiraEn: 28800, usuario: USUARIO };

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

function Salir() {
  const { logout } = useAuth();
  return (
    <button type="button" onClick={() => logout()}>
      Salir
    </button>
  );
}

function renderApp(entrada = '/login') {
  return render(
    <MemoryRouter initialEntries={[entrada]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/mis-solicitudes" element={<Salir />} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

async function enviarLogin() {
  await userEvent.type(screen.getByLabelText('Correo institucional'), 'juan@universidad.edu');
  await userEvent.type(screen.getByLabelText('Contraseña'), 'Secreta123');
  await userEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
}

describe('Sesión única en el login (#430)', () => {
  it('envía idDispositivo (el mismo siempre) en login', async () => {
    const cuerpos = [];
    server.use(
      http.post('*/api/v1/auth/login', async ({ request }) => {
        cuerpos.push(await request.json());
        return HttpResponse.json(RESPUESTA_OK);
      }),
    );
    renderApp();
    await enviarLogin();

    await screen.findByRole('button', { name: 'Salir' });
    expect(cuerpos[0].idDispositivo).toBe(obtenerIdDispositivo());
    expect(localStorage.getItem(CLAVE_DISPOSITIVO)).toBe(cuerpos[0].idDispositivo);
  });

  it('409 sesion-activa muestra el texto del ADR con "hace X" y el navegador', async () => {
    server.use(
      http.post('*/api/v1/auth/login', () =>
        HttpResponse.json(
          {
            type: '/errors/sesion-activa',
            status: 409,
            detail: 'otra sesión',
            codigo: 'sesion-activa',
            inicioSesion: new Date(Date.now() - 12 * 60_000).toISOString(),
            navegador: 'Chrome',
          },
          { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );
    renderApp();
    await enviarLogin();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Tu cuenta ya tiene una sesión activa en otro dispositivo (iniciada hace 12 minutos en Chrome). Ciérrala allí o pide a un administrador que la cierre.',
    );
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it.each([
    ['sesion-expirada', AVISO_SESION_INACTIVIDAD],
    ['sesion-revocada', AVISO_SESION_REVOCADA],
  ])('muestra el aviso %s dejado por el 401 al llegar a /login', async (codigo, texto) => {
    sessionStorage.setItem(CLAVE_AVISO_SESION, codigo);
    renderApp();
    expect(await screen.findByRole('alert')).toHaveTextContent(texto);
  });
});

describe('Cierre de sesión (#430)', () => {
  const conSesion = () =>
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ token: 'jwt', usuario: USUARIO }));

  it('logout llama a POST /auth/logout con el token y limpia lo local', async () => {
    conSesion();
    let cabecera = null;
    server.use(
      http.post('*/api/v1/auth/logout', ({ request }) => {
        cabecera = request.headers.get('Authorization');
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderApp('/mis-solicitudes');
    await userEvent.click(await screen.findByRole('button', { name: 'Salir' }));

    await waitFor(() => expect(cabecera).toBe('Bearer jwt'));
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument();
  });

  it('limpia la sesión local aunque la red falle', async () => {
    conSesion();
    server.use(http.post('*/api/v1/auth/logout', () => HttpResponse.error()));
    renderApp('/mis-solicitudes');
    await userEvent.click(await screen.findByRole('button', { name: 'Salir' }));

    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument();
  });

  it('un 401 en el logout no dispara el manejo global ni deja aviso', async () => {
    conSesion();
    server.use(
      http.post('*/api/v1/auth/logout', () =>
        HttpResponse.json({ status: 401, codigo: 'sesion-revocada' }, { status: 401 }),
      ),
    );
    renderApp('/mis-solicitudes');
    await userEvent.click(await screen.findByRole('button', { name: 'Salir' }));

    await screen.findByRole('heading', { name: 'Iniciar sesión' });
    expect(sessionStorage.getItem(CLAVE_AVISO_SESION)).toBeNull();
  });

  it('otra pestaña que cierra sesión (evento storage) lleva esta a /login', async () => {
    conSesion();
    renderApp('/mis-solicitudes');
    await screen.findByRole('button', { name: 'Salir' });

    act(() => {
      localStorage.removeItem(STORAGE_KEY);
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: null }));
    });

    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument();
  });

  it('el evento storage de otras claves no cierra la sesión', async () => {
    conSesion();
    renderApp('/mis-solicitudes');
    await screen.findByRole('button', { name: 'Salir' });

    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'otra', newValue: null }));
    });

    expect(screen.getByRole('button', { name: 'Salir' })).toBeInTheDocument();
  });
});
