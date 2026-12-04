-- #424: índice por fecha de registro.
-- Los filtros por periodo del dashboard y de las bandejas (ADR-015) acotan solo por
-- fecha_registro (rango semiabierto) y el resto de filtros es opcional; los índices
-- existentes empiezan por estado, solicitante, técnico, categoría o prioridad y no sirven
-- para un rango de fechas aislado. Se elige el índice simple (fecha_registro) y no
-- (fecha_registro, id_categoria): categoría es solo uno de varios filtros opcionales, la
-- cardinalidad de fecha ya acota casi todo el rango y el compuesto ocuparía más sin servir
-- al resto. También sirve al orden por defecto de las listas (fecha_registro DESC).
CREATE INDEX idx_solicitudes_fecha_registro ON solicitudes (fecha_registro);
