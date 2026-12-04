// Cliente HTTP único del frontend (AUTH-15 · API §1.2, ADR-012, arquitectura §4.2).
// - Petición: base `VITE_API_URL` (services/config.js), `Authorization: Bearer` desde la
//   sesión persistida (misma clave que AuthContext, AUTH-03) y JSON automático
//   (FormData/multipart pasa tal cual, sin forzar `Content-Type`).
// - Respuesta: errores RFC 7807 normalizados a `{status, detail, errores, traceId, tipo?,
//   sinConexion?}` — el contrato que ya esperan `interpretarError` (services/errores.js),
//   `DataTable` y las páginas por venir.
// - 401 fuera de `/auth/login`: la sesión expiró → se borra, se deja el aviso de UX §9 y se
//   navega a /login; la LoginPage (AUTH-16) lo muestra con `consumirAvisoSesion()`.
import { API_URL } from './config.js';
import {
  AVISO_SESION_EXPIRADA,
  AVISO_SESION_INACTIVIDAD,
  AVISO_SESION_REVOCADA,
} from './mensajesSesion.js';

// Misma clave que `STORAGE_KEY` de `features/auth/AuthContext.jsx`; la prueba de este módulo
// verifica que no se desincronicen.
export const CLAVE_SESION = 'gestion_univ_auth';

// Aviso de una sola lectura para la LoginPage; en `sessionStorage` sobrevive a la recarga.
export const CLAVE_AVISO_SESION = 'gestion_univ_aviso_sesion';

// Microcopy de UX §9 (sesión expirada) y textos de ADR-016 §6 (inactividad y sesión cerrada).
export { AVISO_SESION_EXPIRADA, AVISO_SESION_INACTIVIDAD, AVISO_SESION_REVOCADA };

// Códigos RFC 7807 (`codigo`) de ADR-016 §6 y el aviso que muestra la LoginPage para cada uno.
export const CODIGO_SESION_EXPIRADA = 'sesion-expirada';
export const CODIGO_SESION_REVOCADA = 'sesion-revocada';
const AVISO_POR_CODIGO = {
  [CODIGO_SESION_EXPIRADA]: AVISO_SESION_INACTIVIDAD,
  [CODIGO_SESION_REVOCADA]: AVISO_SESION_REVOCADA,
};

// Ruta del contrato (su 401 no dispara el manejo global: lo pinta la página) y ruta de la app.
export const RUTA_LOGIN_API = '/auth/login';
export const RUTA_LOGIN = '/login';

// Lee el token de la sesión persistida. Sin sesión (o corrupta) devuelve `null`.
function leerToken() {
  try {
    const crudo = localStorage.getItem(CLAVE_SESION);
    if (!crudo) return null;
    const sesion = JSON.parse(crudo);
    return typeof sesion?.token === 'string' ? sesion.token : null;
  } catch {
    return null;
  }
}

function borrarSesionPersistida() {
  try {
    localStorage.removeItem(CLAVE_SESION);
  } catch {
    // Sin almacenamiento: nada que limpiar.
  }
}

/**
 * Acción por defecto ante un 401 de sesión: limpia la sesión persistida (AuthContext limpia
 * además su estado en memoria cuando se integre), deja el aviso para la LoginPage y navega.
 * `navegar` es inyectable para las pruebas.
 */
export function expirarSesion({ navegar = (ruta) => window.location.assign(ruta), codigo } = {}) {
  borrarSesionPersistida();
  dejarAvisoSesion(codigo);
  navegar(RUTA_LOGIN);
}

/**
 * Deja el aviso que la LoginPage mostrará una vez. Guarda el código (o `1` para el 401 genérico):
 * el texto se resuelve al consumirlo.
 */
export function dejarAvisoSesion(codigo) {
  try {
    sessionStorage.setItem(CLAVE_AVISO_SESION, AVISO_POR_CODIGO[codigo] ? codigo : '1');
  } catch {
    // Sin almacenamiento: el aviso se pierde.
  }
}

// Punto de extensión para que la app (p. ej. AuthProvider en AUTH-16/17) reaccione al 401 sin
// que `services/` dependa de React. Sin configurar, se usa `expirarSesion`.
let alExpirarSesion = expirarSesion;

/** Reemplaza (o restaura) el manejador global de sesión expirada. `configurarApiClient()` resetea. */
export function configurarApiClient({ alExpirarSesion: manejador } = {}) {
  alExpirarSesion = manejador ?? expirarSesion;
}

/** Lee y consume el aviso de sesión (una sola vez). Devuelve el microcopy o `null`. */
export function consumirAvisoSesion() {
  try {
    const guardado = sessionStorage.getItem(CLAVE_AVISO_SESION);
    sessionStorage.removeItem(CLAVE_AVISO_SESION);
    if (guardado == null) return null;
    return AVISO_POR_CODIGO[guardado] ?? AVISO_SESION_EXPIRADA;
  } catch {
    return null;
  }
}

// RFC 7807 → forma única del frontend (ADR-012). `tipo` es el último segmento de `type`:
// permite distinguir los 409 de negocio (ver services/errores.js).
function normalizarError(status, cuerpo) {
  const tipo = typeof cuerpo?.type === 'string' ? cuerpo.type.split('/').pop() : undefined;
  return {
    status,
    detail: typeof cuerpo?.detail === 'string' ? cuerpo.detail : null,
    errores: cuerpo?.errores ?? {},
    traceId: cuerpo?.traceId ?? null,
    ...(tipo ? { tipo } : {}),
    // ADR-016 §6: propiedad `codigo` y, en `sesion-activa`, los datos de la otra sesión.
    ...(typeof cuerpo?.codigo === 'string' ? { codigo: cuerpo.codigo } : {}),
    ...(typeof cuerpo?.inicioSesion === 'string' ? { inicioSesion: cuerpo.inicioSesion } : {}),
    ...(typeof cuerpo?.navegador === 'string' ? { navegador: cuerpo.navegador } : {}),
  };
}

/**
 * Petición al API. Devuelve el cuerpo JSON (o `null` en 204) y lanza el error normalizado
 * `{status, detail, errores, traceId, tipo?}` (o `{status: 0, sinConexion: true}` sin red).
 */
export async function peticion(
  ruta,
  { method = 'GET', body, headers = {}, responseType, ignorar401 = false, ...resto } = {},
) {
  const esFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const cabeceras = { ...headers };

  const token = leerToken();
  if (token && !cabeceras.Authorization) {
    cabeceras.Authorization = `Bearer ${token}`;
  }

  let cuerpoEnviado = body;
  if (body != null && !esFormData) {
    cabeceras['Content-Type'] ??= 'application/json';
    cuerpoEnviado = JSON.stringify(body);
  }

  let respuesta;
  try {
    respuesta = await fetch(`${API_URL}${ruta}`, {
      method,
      headers: cabeceras,
      body: cuerpoEnviado,
      ...resto,
    });
  } catch {
    throw { status: 0, sinConexion: true };
  }

  if (respuesta.ok && responseType === 'blob') return respuesta.blob();

  // El cuerpo se lee una sola vez (json() falla con cuerpos vacíos como el 204).
  let cuerpo = null;
  if (respuesta.status !== 204) {
    const texto = await respuesta.text().catch(() => '');
    if (texto) {
      try {
        cuerpo = JSON.parse(texto);
      } catch {
        cuerpo = null;
      }
    }
  }

  if (!respuesta.ok) {
    const error = normalizarError(respuesta.status, cuerpo);
    if (respuesta.status === 401 && ruta !== RUTA_LOGIN_API && !ignorar401) {
      alExpirarSesion({ codigo: error.codigo });
    }
    throw error;
  }

  return cuerpo;
}

// Azúcar por verbo; `apiClient.peticion` sigue disponible para casos raros.
export const apiClient = {
  peticion,
  get: (ruta, opciones) => peticion(ruta, opciones),
  post: (ruta, body, opciones) => peticion(ruta, { ...opciones, method: 'POST', body }),
  put: (ruta, body, opciones) => peticion(ruta, { ...opciones, method: 'PUT', body }),
  patch: (ruta, body, opciones) => peticion(ruta, { ...opciones, method: 'PATCH', body }),
  del: (ruta, opciones) => peticion(ruta, { ...opciones, method: 'DELETE' }),
};
