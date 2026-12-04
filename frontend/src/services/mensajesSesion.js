// Textos de sesión (UX §9 y ADR-016 §6), compartidos por apiClient y errores sin que uno importe
// al otro (así las pruebas pueden simular apiClient sin romper errores).
export const AVISO_SESION_EXPIRADA = 'Tu sesión expiró. Inicia sesión de nuevo.';
export const AVISO_SESION_INACTIVIDAD =
  'Tu sesión se cerró por inactividad. Inicia sesión de nuevo.';
export const AVISO_SESION_REVOCADA = 'Tu sesión se cerró. Inicia sesión de nuevo.';
