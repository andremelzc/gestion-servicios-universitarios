import { useMemo, useState } from 'react';
import Button from '../../../components/ui/Button.jsx';
import PageHeader from '../../../components/ui/PageHeader.jsx';
import Toast from '../../../components/ui/Toast.jsx';
import DataTable from '../../../components/ui/DataTable.jsx';
import { useAuth } from '../../auth/AuthContext.jsx';
import { useAreas } from '../../dashboard/hooks/useAreas.js';
import { apiClient } from '../../../services/apiClient.js';
import { interpretarError } from '../../../services/errores.js';
import ConfirmarCierreSesion from '../components/ConfirmarCierreSesion.jsx';
import ConfirmarDesactivacion from '../components/ConfirmarDesactivacion.jsx';
import UsuarioFormModal from '../components/UsuarioFormModal.jsx';
import useCrud from '../hooks/useCrud.js';
import { ROLES, etiquetaRol } from '../roles.js';
import Select from '../../../components/ui/Select.jsx';
import '../components/adminUi.css';

// `/admin/usuarios` filtra por `activo` (api-rest §3.6), no por `incluirInactivos`. Como la API no
// fija su valor por defecto, sin la casilla se pide `activo=true` y con ella se omite.
const paramInactivos = (incluir) => (incluir ? {} : { activo: true });

// Constante de módulo: referencia estable para el efecto de foco del formulario.
const SIN_ERROR = { general: null, campos: {} };

/**
 * Administración de usuarios (US-17, US-34, W-09). Contenedor: `useCrud` aporta el listado
 * paginado, la búsqueda y las mutaciones; la tabla es de presentación. Los filtros de rol y área
 * son estado local de la página y viajan como parámetros de la consulta (`rol`, `idArea`); no se
 * reflejan en la URL del navegador.
 */
export default function UsuariosPage() {
  const [rol, setRol] = useState('');
  const [idArea, setIdArea] = useState('');
  const crud = useCrud('/admin/usuarios', { paramInactivos, filtros: { rol, idArea } });
  const { usuario: sesion } = useAuth(); // CA-11: no se ofrece la baja de la cuenta propia
  const { areas, error: errorAreas, reintentar: reintentarAreas } = useAreas(true);
  // { tipo: 'crear' | 'editar' | 'desactivar' | 'sesion', fila? }
  const [dialogo, setDialogo] = useState(null);
  const [aviso, setAviso] = useState('');
  const [cerrandoSesion, setCerrandoSesion] = useState(false);
  const [errorSesion, setErrorSesion] = useState(null);
  const { general, campos } = crud.errorMutacion ?? SIN_ERROR;

  const abrir = (siguiente) => {
    crud.limpiarErrorMutacion();
    setErrorSesion(null);
    setAviso('');
    setDialogo(siguiente);
  };
  const cerrar = () => {
    crud.limpiarErrorMutacion();
    setErrorSesion(null);
    setDialogo(null);
  };

  // ADR-016 §5: cierre forzado (`DELETE /admin/usuarios/{id}/sesion`, 204; 409 si ya no hay sesión).
  // No es una mutación del CRUD (no cambia el usuario): se refresca el listado para que la fila
  // refleje `sesionActiva`, también tras un 409 (la sesión ya se había cerrado).
  async function cerrarSesionDe(fila) {
    setErrorSesion(null);
    setCerrandoSesion(true);
    try {
      await apiClient.del(`/admin/usuarios/${fila.id}/sesion`);
      setDialogo(null);
      setAviso(`Sesión de «${nombreDe(fila)}» cerrada.`);
    } catch (error) {
      setErrorSesion(interpretarError(error).general);
    } finally {
      setCerrandoSesion(false);
      crud.refetch();
    }
  }

  // Si la mutación falla, el diálogo sigue abierto y `errorMutacion` lleva el motivo.
  async function ejecutar(mutacion, mensaje) {
    const { ok } = await mutacion();
    if (!ok) return;
    setDialogo(null);
    setAviso(mensaje);
  }

  const guardar = (datos) => {
    const nombre = `${datos.nombre} ${datos.apellido}`;
    return dialogo.tipo === 'crear'
      ? ejecutar(() => crud.crear(datos), `Usuario «${nombre}» creado.`)
      : ejecutar(() => crud.actualizar(dialogo.fila.id, datos), `Usuario «${nombre}» actualizado.`);
  };

  const nombreDe = (fila) => `${fila.nombre} ${fila.apellido}`;
  const reactivar = (fila) => {
    setAviso(''); // un éxito anterior no debe quedar junto a un error nuevo
    return ejecutar(() => crud.reactivar(fila.id), `Usuario «${nombreDe(fila)}» reactivado.`);
  };
  // "Cerrar sesión": solo con sesión viva y que no sea la propia (cerrarla sacaría al administrador
  // de la pantalla; para eso está el menú de usuario). Si no aplica, queda con `aria-disabled` (en
  // el orden de tabulación) y el motivo se ve como texto, no solo como tooltip.
  const botonCerrarSesion = (fila) => {
    const motivo =
      fila.id === sesion?.id
        ? 'Es tu sesión actual: ciérrala desde el menú de usuario.'
        : !fila.sesionActiva
          ? 'Sin sesión activa.'
          : null;
    if (!motivo) {
      return (
        <button
          type="button"
          className="admin-boton"
          aria-label={`Cerrar sesión de ${nombreDe(fila)}`}
          onClick={() => abrir({ tipo: 'sesion', fila })}
        >
          Cerrar sesión
        </button>
      );
    }
    return (
      <>
        <button
          type="button"
          className="admin-boton"
          aria-label={`Cerrar sesión de ${nombreDe(fila)}`}
          aria-disabled="true"
          aria-describedby={`sin-sesion-${fila.id}`}
        >
          Cerrar sesión
        </button>
        <span id={`sin-sesion-${fila.id}`} className="admin-nota">
          {motivo}
        </span>
      </>
    );
  };
  const formularioAbierto = dialogo?.tipo === 'crear' || dialogo?.tipo === 'editar';

  const nombreArea = useMemo(() => new Map(areas.map((a) => [a.id, a.nombre])), [areas]);

  const columnas = [
    {
      key: 'nombre',
      header: 'Nombre',
      render: (u) => `${u.nombre} ${u.apellido}`,
    },
    { key: 'correo', header: 'Correo' },
    { key: 'rol', header: 'Rol', render: (u) => etiquetaRol(u.rol) },
    {
      key: 'idArea',
      header: 'Área',
      render: (u) =>
        u.idArea == null ? 'Sin área' : (nombreArea.get(u.idArea) ?? `Área ${u.idArea}`),
    },
    { key: 'activo', header: 'Estado', tipo: 'activo' },
    {
      key: 'sesionActiva',
      header: 'Sesión activa',
      render: (u) => (u.sesionActiva ? 'Sí' : 'No'),
    },
  ];

  const filtros = (
    <>
      <label className="data-table__campo">
        Rol
        <Select
          className="data-table__control"
          value={rol}
          onChange={(e) => setRol(e.target.value)}
        >
          <option value="">Todos</option>
          {ROLES.map((r) => (
            <option key={r.codigo} value={r.codigo}>
              {r.etiqueta}
            </option>
          ))}
        </Select>
      </label>
      {areas.length > 0 && (
        <label className="data-table__campo">
          Área
          <Select
            className="data-table__control"
            value={idArea}
            onChange={(e) => setIdArea(e.target.value)}
          >
            <option value="">Todas</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nombre}
              </option>
            ))}
          </Select>
        </label>
      )}
    </>
  );

  return (
    <main className="admin-pagina">
      <PageHeader
        titulo="Administración de usuarios"
        descripcion="Gestiona las cuentas, los roles y las áreas de los usuarios."
        icono="users"
        acciones={
          <Button icono="plus" onClick={() => abrir({ tipo: 'crear' })}>
            Nuevo usuario
          </Button>
        }
      />

      <Toast mensaje={aviso} />
      {!dialogo && general && (
        <p role="alert" className="admin-error">
          {general}
        </p>
      )}
      {errorAreas && (
        <p role="alert" className="admin-error">
          No se pudieron cargar las áreas: el filtro por área no está disponible y no se pueden
          guardar técnicos ni supervisores.{' '}
          <button type="button" className="admin-boton" onClick={reintentarAreas}>
            Reintentar
          </button>
        </p>
      )}

      <DataTable
        caption="Usuarios"
        columns={columnas}
        data={crud.data}
        isLoading={crud.isLoading}
        error={crud.error}
        onRetry={crud.onRetry}
        search={crud.search}
        onSearchChange={crud.onSearchChange}
        appliedSearch={crud.appliedSearch}
        includeInactive={crud.includeInactive}
        onIncludeInactiveChange={crud.onIncludeInactiveChange}
        page={crud.page}
        onPageChange={crud.onPageChange}
        etiquetasActivo={{ activo: 'Activo', inactivo: 'Inactivo' }}
        filters={filtros}
        emptyMessage="No hay usuarios que coincidan con los filtros."
        renderActions={(fila) =>
          fila.activo ? (
            <>
              <button
                type="button"
                className="admin-boton"
                aria-label={`Editar ${nombreDe(fila)}`}
                onClick={() => abrir({ tipo: 'editar', fila })}
              >
                Editar
              </button>
              {botonCerrarSesion(fila)}
              {fila.id === sesion?.id ? (
                // CA-11: no se puede desactivar la cuenta propia. `aria-disabled` (y no
                // `disabled`) deja el botón en el orden de tabulación para anunciar el motivo.
                <>
                  <button
                    type="button"
                    className="admin-boton"
                    aria-label={`Desactivar ${nombreDe(fila)}`}
                    aria-disabled="true"
                    aria-describedby={`propia-${fila.id}`}
                    title="No puedes desactivar tu propia cuenta."
                  >
                    Desactivar
                  </button>
                  <span id={`propia-${fila.id}`} className="data-table__sr-only">
                    No puedes desactivar tu propia cuenta.
                  </span>
                </>
              ) : (
                <button
                  type="button"
                  className="admin-boton"
                  aria-label={`Desactivar ${nombreDe(fila)}`}
                  onClick={() => abrir({ tipo: 'desactivar', fila })}
                >
                  Desactivar
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              className="admin-boton"
              aria-label={`Reactivar ${nombreDe(fila)}`}
              disabled={crud.isSaving}
              onClick={() => reactivar(fila)}
            >
              Reactivar
            </button>
          )
        }
      />

      <UsuarioFormModal
        isOpen={formularioAbierto}
        usuario={dialogo?.tipo === 'editar' ? dialogo.fila : null}
        areas={areas}
        errorAreas={errorAreas}
        onReintentarAreas={reintentarAreas}
        onClose={cerrar}
        onSubmit={guardar}
        isSaving={crud.isSaving}
        errorGeneral={general}
        errorCampos={campos}
      />
      <ConfirmarDesactivacion
        isOpen={dialogo?.tipo === 'desactivar'}
        nombre={dialogo?.fila ? nombreDe(dialogo.fila) : ''}
        onCancel={cerrar}
        onConfirm={() =>
          ejecutar(
            () => crud.desactivar(dialogo.fila.id),
            `Usuario «${nombreDe(dialogo.fila)}» desactivado.`,
          )
        }
        isSaving={crud.isSaving}
        error={general}
      />
      <ConfirmarCierreSesion
        isOpen={dialogo?.tipo === 'sesion'}
        nombre={dialogo?.fila ? nombreDe(dialogo.fila) : ''}
        onCancel={cerrar}
        onConfirm={() => cerrarSesionDe(dialogo.fila)}
        isSaving={cerrandoSesion}
        error={errorSesion}
      />
    </main>
  );
}
