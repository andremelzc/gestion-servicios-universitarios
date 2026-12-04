-- =============================================================================
-- V3 - Sesiones de usuario (ADR-016: sesion unica por cuenta)
--
-- Una fila por sesion iniciada (login o registro). El `jti` del JWT identifica
-- la sesion. La columna generada `sesion_viva` vale id_usuario mientras la
-- sesion no este revocada y NULL despues; su indice UNIQUE impide, a nivel de
-- base de datos, dos sesiones vivas del mismo usuario (MySQL permite varios
-- NULL en un indice unico). La entidad JPA NO mapea esta columna.
-- =============================================================================
CREATE TABLE sesiones_usuario (
    id                BIGINT       NOT NULL AUTO_INCREMENT,
    id_usuario        BIGINT       NOT NULL,
    jti               VARCHAR(36)  NOT NULL,
    id_dispositivo    VARCHAR(64)  NOT NULL,
    navegador         VARCHAR(100) NOT NULL,
    ip                VARCHAR(45)  NULL,
    fecha_creacion    TIMESTAMP(3) NOT NULL,
    ultimo_movimiento TIMESTAMP(3) NOT NULL,
    revocada_en       TIMESTAMP(3) NULL,
    motivo_revocacion VARCHAR(30)  NULL,
    revocada_por      BIGINT       NULL,
    sesion_viva       BIGINT GENERATED ALWAYS AS
                          (CASE WHEN revocada_en IS NULL THEN id_usuario END) VIRTUAL,
    CONSTRAINT pk_sesiones_usuario PRIMARY KEY (id),
    CONSTRAINT uq_sesiones_jti UNIQUE (jti),
    CONSTRAINT uq_sesiones_viva UNIQUE (sesion_viva),
    CONSTRAINT fk_sesiones_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios (id),
    CONSTRAINT fk_sesiones_revocada_por FOREIGN KEY (revocada_por) REFERENCES usuarios (id)
) ENGINE=InnoDB;

CREATE INDEX idx_sesiones_usuario ON sesiones_usuario (id_usuario, revocada_en);
