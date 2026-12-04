// Normalización de errores a texto de UI (arquitectura-tecnica §4.2, junto a apiClient).
// Microcopy de docs/01-definicion/ux-ui-prototipo.md §9.
import { AVISO_SESION_INACTIVIDAD, AVISO_SESION_REVOCADA } from './mensajesSesion.js';

const INESPERADO = 'Ocurrió un error inesperado.';
const SIN_CONEXION = 'Sin conexión. Revisa tu internet e inténtalo de nuevo.';
const TRANSICION_INVALIDA =
  'Esta solicitud ya cambió de estado. Actualiza la página para ver su situación actual.';
const MENSAJES = {
  403: 'No tienes permiso para realizar esta acción.',
  404: 'No encontramos esa solicitud. Es posible que no exista o no tengas acceso.',
  429: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
};

const SESION_INACTIVIDAD = AVISO_SESION_INACTIVIDAD;
const SESION_REVOCADA = AVISO_SESION_REVOCADA;

const MINUTO_MS = 60_000;
const HORA_MS = 60 * MINUTO_MS;
const DIA_MS = 24 * HORA_MS;

const plural = (n, singular, pluralTexto) => `${n} ${n === 1 ? singular : pluralTexto}`;

/**
 * "hace X" en español a partir de un instante ISO-8601 (`inicioSesion`). Redondea hacia abajo a la
 * unidad mayor: minutos, horas o días. Un instante inválido devuelve `null`.
 */
export function tiempoRelativo(instanteIso, ahora = Date.now()) {
  const desde = Date.parse(instanteIso);
  if (Number.isNaN(desde)) return null;
  const diferencia = Math.max(0, ahora - desde);
  if (diferencia < MINUTO_MS) return 'hace menos de un minuto';
  if (diferencia < HORA_MS)
    return `hace ${plural(Math.floor(diferencia / MINUTO_MS), 'minuto', 'minutos')}`;
  if (diferencia < DIA_MS)
    return `hace ${plural(Math.floor(diferencia / HORA_MS), 'hora', 'horas')}`;
  return `hace ${plural(Math.floor(diferencia / DIA_MS), 'día', 'días')}`;
}

// ADR-016 §6 · `sesion-activa`: "(iniciada hace X en Y)". Sin datos de la otra sesión se omite.
function mensajeSesionActiva({ inicioSesion, navegador }) {
  const hace = inicioSesion ? tiempoRelativo(inicioSesion) : null;
  const detalle = [hace, navegador ? `en ${navegador}` : null].filter(Boolean).join(' ');
  return (
    'Tu cuenta ya tiene una sesión activa en otro dispositivo' +
    `${detalle ? ` (iniciada ${detalle})` : ''}. ` +
    'Ciérrala allí o pide a un administrador que la cierre.'
  );
}

/**
 * Traduce el error normalizado por apiClient a `{general, campos}`:
 * `{status, detail, errores, traceId, tipo?, sinConexion?}` (ADR-012). Nunca lee `error.message`.
 * - `campos`: mapa campo → mensaje (solo 400 con `errores`).
 * - `general`: aviso que no pertenece a un campo. Los campos de `errores` que no estén en
 *   `camposConocidos` también pasan a `general`; si no se indica, todos quedan en `campos`.
 * - `tipo`: último segmento del `type` RFC 7807 (p. ej. `transicion-invalida`). La API usa el
 *   mismo 409 para una transición inválida y para reglas de negocio (RN-07, duplicados), y solo
 *   `tipo` permite distinguirlos: ADR-012 debería conservarlo. Sin `tipo`, un 409 con `detail`
 *   muestra el `detail`; sin `detail`, el texto de transición de §9.
 */
export function interpretarError(error, camposConocidos) {
  if (!error) return { general: null, campos: {} };
  const { status, detail, errores, traceId, tipo, sinConexion } = error;
  const sola = (general) => ({ general, campos: {} });

  if (sinConexion || status === 0) return sola(SIN_CONEXION);
  if (MENSAJES[status]) return sola(MENSAJES[status]);
  if (status === 409 && error.codigo === 'sesion-activa') return sola(mensajeSesionActiva(error));
  if (status === 401 && error.codigo === 'sesion-expirada') return sola(SESION_INACTIVIDAD);
  if (status === 401 && error.codigo === 'sesion-revocada') return sola(SESION_REVOCADA);
  if (status === 409)
    return sola(
      tipo === 'transicion-invalida' ? TRANSICION_INVALIDA : detail || TRANSICION_INVALIDA,
    );
  if (status === 400) {
    const campos = errores ?? {};
    if (Object.keys(campos).length === 0) return sola(detail || INESPERADO);
    const otros = camposConocidos
      ? Object.entries(campos).filter(([campo]) => !camposConocidos.includes(campo))
      : [];
    return { general: otros.map(([, mensaje]) => mensaje).join(' ') || null, campos };
  }
  if (status >= 500 || status === 401) {
    return sola(
      traceId
        ? `${INESPERADO} Si persiste, informa este código de soporte: ${traceId}.`
        : INESPERADO,
    );
  }
  return sola(detail || INESPERADO);
}
