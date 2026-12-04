// Filtros de las listas y del dashboard reflejados en la URL (query params): sobreviven a F5 y se
// pueden compartir. Los vacíos no se escriben, para que la URL solo muestre lo que está activo.
import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

const vacio = (valor) => valor === undefined || valor === null || valor === '' || valor === false;

/**
 * Copia de `params` con los cambios de `parcial` aplicados: un valor vacío (`''`, `null`,
 * `undefined`, `false`) borra el parámetro y `true` se escribe como `1`.
 */
export function aplicarParametros(params, parcial) {
  const copia = new URLSearchParams(params);
  for (const [clave, valor] of Object.entries(parcial)) {
    if (vacio(valor)) copia.delete(clave);
    else copia.set(clave, valor === true ? '1' : String(valor));
  }
  return copia;
}

/** `[params, cambiar(parcial)]` sobre `useSearchParams`; cada cambio reemplaza la entrada del historial. */
export function useParametrosUrl() {
  const [params, setParams] = useSearchParams();
  const cambiar = useCallback(
    (parcial) => setParams((actuales) => aplicarParametros(actuales, parcial), { replace: true }),
    [setParams],
  );
  return [params, cambiar];
}

/** Orden `sort=campo,asc|desc` (convención de Spring que usa el API) como `{ campo, direccion }`. */
export function leerOrden(params, permitidos) {
  const [campo, direccion = 'asc'] = (params.get('sort') ?? '').split(',');
  if (!permitidos.includes(campo) || !['asc', 'desc'].includes(direccion)) return null;
  return { campo, direccion };
}

export const textoOrden = (orden) => (orden ? `${orden.campo},${orden.direccion}` : '');
