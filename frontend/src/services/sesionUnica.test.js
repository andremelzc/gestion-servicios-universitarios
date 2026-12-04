import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../test/server.js';
import {
  AVISO_SESION_INACTIVIDAD,
  AVISO_SESION_REVOCADA,
  CLAVE_AVISO_SESION,
  CLAVE_SESION,
  configurarApiClient,
  consumirAvisoSesion,
  expirarSesion,
  peticion,
} from './apiClient.js';
import { CLAVE_DISPOSITIVO, obtenerIdDispositivo } from './dispositivo.js';
import { interpretarError, tiempoRelativo } from './errores.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  configurarApiClient();
});

describe('id de dispositivo (ADR-016 §3)', () => {
  it('genera un UUID una sola vez y lo conserva en una clave propia', () => {
    const primero = obtenerIdDispositivo();
    expect(primero).toMatch(UUID);
    expect(obtenerIdDispositivo()).toBe(primero);
    expect(localStorage.getItem(CLAVE_DISPOSITIVO)).toBe(primero);
    expect(CLAVE_DISPOSITIVO).not.toBe(CLAVE_SESION);
  });

  it('reutiliza el id ya guardado y no lo borra al cerrar sesión', () => {
    localStorage.setItem(CLAVE_DISPOSITIVO, 'ya-guardado');
    expect(obtenerIdDispositivo()).toBe('ya-guardado');
    expirarSesion({ navegar: () => {} });
    expect(localStorage.getItem(CLAVE_DISPOSITIVO)).toBe('ya-guardado');
  });
});

describe('tiempoRelativo', () => {
  const ahora = Date.parse('2026-12-04T12:00:00Z');
  const hace = (ms) => new Date(ahora - ms).toISOString();

  it.each([
    [30_000, 'hace menos de un minuto'],
    [60_000, 'hace 1 minuto'],
    [5 * 60_000, 'hace 5 minutos'],
    [60 * 60_000, 'hace 1 hora'],
    [3 * 3_600_000 + 59 * 60_000, 'hace 3 horas'],
    [86_400_000, 'hace 1 día'],
    [3 * 86_400_000, 'hace 3 días'],
  ])('%i ms → %s', (ms, esperado) => {
    expect(tiempoRelativo(hace(ms), ahora)).toBe(esperado);
  });

  it('un instante inválido devuelve null', () => {
    expect(tiempoRelativo('no-es-fecha', ahora)).toBeNull();
  });
});

describe('interpretarError: sesión única (ADR-016 §6)', () => {
  it('409 sesion-activa compone el texto exacto con "hace X" y el navegador', () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-04T12:00:00Z') });
    try {
      const { general } = interpretarError({
        status: 409,
        codigo: 'sesion-activa',
        detail: 'otro texto',
        inicioSesion: '2026-12-04T11:55:00Z',
        navegador: 'Chrome',
      });
      expect(general).toBe(
        'Tu cuenta ya tiene una sesión activa en otro dispositivo (iniciada hace 5 minutos en Chrome). Ciérrala allí o pide a un administrador que la cierre.',
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('409 sesion-activa sin datos de la otra sesión omite el paréntesis', () => {
    expect(interpretarError({ status: 409, codigo: 'sesion-activa' }).general).toBe(
      'Tu cuenta ya tiene una sesión activa en otro dispositivo. Ciérrala allí o pide a un administrador que la cierre.',
    );
  });

  it('401 sesion-expirada y sesion-revocada usan los textos del ADR', () => {
    expect(interpretarError({ status: 401, codigo: 'sesion-expirada' }).general).toBe(
      AVISO_SESION_INACTIVIDAD,
    );
    expect(interpretarError({ status: 401, codigo: 'sesion-revocada' }).general).toBe(
      AVISO_SESION_REVOCADA,
    );
    expect(AVISO_SESION_INACTIVIDAD).toBe(
      'Tu sesión se cerró por inactividad. Inicia sesión de nuevo.',
    );
    expect(AVISO_SESION_REVOCADA).toBe('Tu sesión se cerró. Inicia sesión de nuevo.');
  });
});

describe('apiClient: 401 de sesión única', () => {
  const problema401 = (codigo) =>
    HttpResponse.json(
      { type: `/errors/${codigo}`, status: 401, detail: 'x', codigo },
      { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
    );

  it('normaliza codigo, inicioSesion y navegador del 409', async () => {
    server.use(
      http.post('*/api/v1/auth/login', () =>
        HttpResponse.json(
          {
            type: '/errors/sesion-activa',
            status: 409,
            codigo: 'sesion-activa',
            inicioSesion: '2026-12-04T11:00:00Z',
            navegador: 'Chrome en Windows',
          },
          { status: 409 },
        ),
      ),
    );
    await expect(peticion('/auth/login', { method: 'POST', body: {} })).rejects.toMatchObject({
      status: 409,
      codigo: 'sesion-activa',
      inicioSesion: '2026-12-04T11:00:00Z',
      navegador: 'Chrome en Windows',
    });
  });

  it.each([
    ['sesion-expirada', AVISO_SESION_INACTIVIDAD],
    ['sesion-revocada', AVISO_SESION_REVOCADA],
  ])('401 %s limpia la sesión, redirige a /login y deja su aviso', async (codigo, aviso) => {
    localStorage.setItem(CLAVE_SESION, JSON.stringify({ token: 't', usuario: { id: 1 } }));
    server.use(http.get('*/api/v1/solicitudes', () => problema401(codigo)));
    const navegar = vi.fn();
    configurarApiClient({
      alExpirarSesion: (opciones) => expirarSesion({ ...opciones, navegar }),
    });

    await expect(peticion('/solicitudes')).rejects.toMatchObject({ status: 401, codigo });

    expect(navegar).toHaveBeenCalledExactlyOnceWith('/login');
    expect(localStorage.getItem(CLAVE_SESION)).toBeNull();
    expect(sessionStorage.getItem(CLAVE_AVISO_SESION)).toBe(codigo);
    expect(consumirAvisoSesion()).toBe(aviso);
    expect(consumirAvisoSesion()).toBeNull();
  });

  it('con ignorar401 no dispara el manejo global (logout sin bucles)', async () => {
    server.use(http.post('*/api/v1/auth/logout', () => problema401('sesion-revocada')));
    const manejador = vi.fn();
    configurarApiClient({ alExpirarSesion: manejador });

    await expect(
      peticion('/auth/logout', { method: 'POST', ignorar401: true }),
    ).rejects.toMatchObject({ status: 401 });
    expect(manejador).not.toHaveBeenCalled();
  });
});
