import { useCallback, useEffect, useRef, useState } from 'react';

// ADR-016 §4: el servidor libera la sesión a los 30 min sin peticiones. El cliente avisa a los
// 28 min sin actividad del usuario y cierra a los 30.
export const AVISO_MS = 28 * 60_000;
export const CIERRE_MS = 30 * 60_000;

const TICK_MS = 1000;
// Eventos que cuentan como actividad; se atienden como mucho una vez por segundo (throttle).
const EVENTOS = ['pointerdown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click'];
const THROTTLE_MS = 1000;
// La actividad se comparte entre pestañas del mismo navegador: quien trabaja en una no debe ver
// el aviso en otra. Se escribe como mucho cada 5 s.
export const CLAVE_ACTIVIDAD = 'gestion_univ_actividad';
const COMPARTIR_MS = 5000;
// Con actividad, se renueva el movimiento en el servidor como mucho cada 5 min (el servidor ya
// limita su escritura a una por minuto); sin esto, quien lee o escribe sin lanzar peticiones
// vería su sesión caducar en el servidor aunque el cliente la considere activa.
export const RENOVAR_MS = 5 * 60_000;

function leerActividadCompartida() {
  try {
    const valor = Number(localStorage.getItem(CLAVE_ACTIVIDAD));
    return Number.isFinite(valor) ? valor : 0;
  } catch {
    return 0;
  }
}

/**
 * Temporizador de inactividad (ADR-016 §4).
 * - `activo`: solo corre con sesión.
 * - `onRenovar()`: petición ligera autenticada que renueva el último movimiento en el servidor;
 *   se llama con "Seguir conectado" (debe devolver una promesa) y, en silencio, cada
 *   `RENOVAR_MS` si hubo actividad.
 * - `onExpirar()`: se llama una vez al llegar a 30 min sin actividad.
 * Devuelve `{ enAviso, restanteMs, seguirConectado, error, renovando }`. Con el aviso abierto la
 * actividad ya no lo descarta: hay que elegir "Seguir conectado".
 */
export default function useInactividad({ activo, onRenovar, onExpirar }) {
  const [restanteMs, setRestanteMs] = useState(null);
  const [renovando, setRenovando] = useState(false);
  const [error, setError] = useState(false);
  const ultimaActividad = useRef(0);
  const ultimaRenovacion = useRef(0);
  const ultimoEvento = useRef(0);
  const ultimoCompartido = useRef(0);
  const expirado = useRef(false);
  const enAvisoRef = useRef(false);
  const onRenovarRef = useRef(onRenovar);
  const onExpirarRef = useRef(onExpirar);

  useEffect(() => {
    onRenovarRef.current = onRenovar;
    onExpirarRef.current = onExpirar;
  });

  const registrarActividad = useCallback((ahora = Date.now()) => {
    ultimaActividad.current = ahora;
    if (ahora - ultimoCompartido.current >= COMPARTIR_MS) {
      ultimoCompartido.current = ahora;
      try {
        localStorage.setItem(CLAVE_ACTIVIDAD, String(ahora));
      } catch {
        // Sin almacenamiento: cada pestaña cuenta su propia actividad.
      }
    }
  }, []);

  useEffect(() => {
    if (!activo) return undefined;
    const inicio = Date.now();
    ultimaActividad.current = inicio;
    ultimaRenovacion.current = inicio;
    ultimoCompartido.current = 0;
    expirado.current = false;
    enAvisoRef.current = false;

    const alActividad = () => {
      if (enAvisoRef.current) return;
      const ahora = Date.now();
      if (ahora - ultimoEvento.current < THROTTLE_MS) return;
      ultimoEvento.current = ahora;
      registrarActividad(ahora);
    };
    for (const evento of EVENTOS) {
      window.addEventListener(evento, alActividad, { passive: true, capture: true });
    }

    const tick = setInterval(() => {
      if (expirado.current) return;
      const ahora = Date.now();
      const actividad = Math.max(ultimaActividad.current, leerActividadCompartida());
      const inactivoMs = ahora - actividad;

      if (inactivoMs >= CIERRE_MS) {
        expirado.current = true;
        enAvisoRef.current = false;
        setRestanteMs(null);
        onExpirarRef.current?.();
        return;
      }
      if (inactivoMs >= AVISO_MS) {
        enAvisoRef.current = true;
        setRestanteMs(CIERRE_MS - inactivoMs);
        return;
      }
      if (enAvisoRef.current) {
        // La actividad de otra pestaña (o una renovación) cerró el aviso.
        enAvisoRef.current = false;
        setRestanteMs(null);
      }
      if (actividad > ultimaRenovacion.current && ahora - ultimaRenovacion.current >= RENOVAR_MS) {
        ultimaRenovacion.current = ahora;
        Promise.resolve(onRenovarRef.current?.()).catch(() => undefined);
      }
    }, TICK_MS);

    return () => {
      clearInterval(tick);
      for (const evento of EVENTOS) {
        window.removeEventListener(evento, alActividad, { capture: true });
      }
    };
  }, [activo, registrarActividad]);

  const seguirConectado = useCallback(async () => {
    setRenovando(true);
    setError(false);
    try {
      await onRenovarRef.current?.();
      const ahora = Date.now();
      ultimaRenovacion.current = ahora;
      ultimoCompartido.current = 0;
      enAvisoRef.current = false;
      registrarActividad(ahora);
      setRestanteMs(null);
    } catch {
      // Un 401 ya lo atendió el manejador global (redirige a /login); otro fallo deja el aviso.
      setError(true);
    } finally {
      setRenovando(false);
    }
  }, [registrarActividad]);

  return {
    enAviso: restanteMs !== null,
    restanteMs: restanteMs ?? 0,
    seguirConectado,
    renovando,
    error,
  };
}
