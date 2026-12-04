// Id de dispositivo (ADR-016 §3): "mismo dispositivo" = mismo navegador. Se genera una vez (UUID),
// se guarda en `localStorage` con clave propia (distinta de la sesión: sobrevive al cierre de
// sesión) y se envía en `login` y `registro` como `idDispositivo`.
export const CLAVE_DISPOSITIVO = 'gestion_univ_dispositivo';

function generarUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Contextos sin `randomUUID` (HTTP no seguro): UUID v4 con `getRandomValues`.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

let enMemoria = null;

/** Devuelve el id del dispositivo; lo crea y persiste en la primera llamada. */
export function obtenerIdDispositivo() {
  try {
    const guardado = localStorage.getItem(CLAVE_DISPOSITIVO);
    if (guardado) return guardado;
    const nuevo = generarUuid();
    localStorage.setItem(CLAVE_DISPOSITIVO, nuevo);
    return nuevo;
  } catch {
    // Sin almacenamiento: el id dura lo que la página (el servidor lo tratará como otro dispositivo
    // al recargar, que es el comportamiento seguro).
    enMemoria ??= generarUuid();
    return enMemoria;
  }
}
