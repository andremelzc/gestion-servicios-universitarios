import ConfirmDialog from '../../../components/ui/ConfirmDialog.jsx';

// Cierre forzado de la sesión de un usuario (ADR-016 §5, #433).
export default function ConfirmarCierreSesion({
  isOpen,
  nombre,
  onConfirm,
  onCancel,
  isSaving = false,
  error = null,
}) {
  return (
    <ConfirmDialog
      isOpen={isOpen}
      titulo={`Cerrar la sesión de ${nombre}`}
      descripcion={`${nombre} saldrá de inmediato del sistema y tendrá que iniciar sesión de nuevo. Los cambios sin guardar en su pantalla se perderán.`}
      onConfirm={onConfirm}
      onCancel={onCancel}
      isSaving={isSaving}
      error={error}
      confirmLabel="Cerrar sesión"
      savingLabel="Cerrando sesión…"
    />
  );
}
