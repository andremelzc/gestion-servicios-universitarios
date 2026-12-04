import { useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../../../components/ui/Button.jsx';
import Modal from '../../../components/ui/Modal.jsx';
import '../../../components/ui/ConfirmDialog.css';
import {
  apiClient,
  dejarAvisoSesion,
  CODIGO_SESION_EXPIRADA,
} from '../../../services/apiClient.js';
import { useAuth } from '../AuthContext.jsx';
import useInactividad from '../useInactividad.js';

// Petición ligera autenticada que renueva el último movimiento de la sesión en el servidor
// (ADR-016 §4). `GET /auth/me` ya existe (api-rest §3.1) y no tiene efectos.
const renovarSesion = () => apiClient.get('/auth/me');

function formatear(restanteMs) {
  const total = Math.max(0, Math.ceil(restanteMs / 1000));
  const minutos = Math.floor(total / 60);
  return `${minutos}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * Aviso de cierre por inactividad (ADR-016 §4, issue #430): a los 28 min sin actividad abre un
 * diálogo accesible ("tu sesión se cerrará en 2 min") con "Seguir conectado"; a los 30 min cierra
 * la sesión y lleva a /login con el aviso de inactividad. Se monta dentro del shell autenticado.
 */
export default function AvisoInactividad() {
  const { isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const seguirRef = useRef(null);

  const cerrarPorInactividad = useCallback(() => {
    dejarAvisoSesion(CODIGO_SESION_EXPIRADA);
    logout();
    navigate('/login', { replace: true, state: null });
  }, [logout, navigate]);

  const { enAviso, restanteMs, seguirConectado, renovando, error } = useInactividad({
    activo: isAuthenticated,
    onRenovar: renovarSesion,
    onExpirar: cerrarPorInactividad,
  });

  return (
    <Modal
      isOpen={enAviso}
      role="alertdialog"
      titulo="Tu sesión está por cerrarse"
      descripcion="Por seguridad, tu sesión se cerrará en 2 min por inactividad."
      closeOnEsc={false}
      initialFocusRef={seguirRef}
    >
      <p aria-hidden="true">Tiempo restante: {formatear(restanteMs)}</p>
      {error && (
        <p role="alert" className="confirm-dialog__error">
          No se pudo renovar la sesión. Inténtalo de nuevo.
        </p>
      )}
      <div className="confirm-dialog__acciones">
        <Button variante="secundario" onClick={cerrarPorInactividad} disabled={renovando}>
          Cerrar sesión
        </Button>
        <Button ref={seguirRef} cargando={renovando} onClick={seguirConectado}>
          Seguir conectado
        </Button>
      </div>
    </Modal>
  );
}
