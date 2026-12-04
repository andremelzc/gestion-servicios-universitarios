DELETE FROM solicitudes WHERE codigo LIKE 'DASH-01-%' OR codigo LIKE 'DASH-02-%';
DELETE FROM sesiones_usuario WHERE id_usuario IN (SELECT id FROM usuarios WHERE codigo_institucional LIKE 'QA06-%' OR codigo_institucional LIKE 'DASH01-EST-%');
DELETE FROM usuarios WHERE codigo_institucional LIKE 'QA06-%' OR codigo_institucional LIKE 'DASH01-EST-%';
