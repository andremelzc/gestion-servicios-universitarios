import { http, HttpResponse } from 'msw';

// Contrato de sesión única (ADR-016): `POST /auth/logout` → 204 y `GET /auth/me` (petición ligera
// con la que "Seguir conectado" renueva el último movimiento). Las pruebas que necesitan 401 o
// 409 los sobrescriben con `server.use`.
export const handlersAuth = [
  http.post('*/api/v1/auth/logout', () => new HttpResponse(null, { status: 204 })),
  http.get('*/api/v1/auth/me', () =>
    HttpResponse.json({ id: 1, nombre: 'Sesión', apellido: 'Prueba', rol: 'ESTUDIANTE' }),
  ),
];
