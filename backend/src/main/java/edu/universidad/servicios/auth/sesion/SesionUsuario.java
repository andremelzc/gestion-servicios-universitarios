package edu.universidad.servicios.auth.sesion;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.Setter;

/**
 * Sesión de un usuario (ADR-016). Las marcas de tiempo se guardan en UTC. La columna generada
 * {@code sesion_viva} que garantiza una sola sesión viva por usuario no se mapea aquí.
 */
@Entity
@Table(name = "sesiones_usuario")
@Getter
@Setter
public class SesionUsuario {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "id_usuario", nullable = false, updatable = false)
    private Long idUsuario;

    @Column(nullable = false, updatable = false, length = 36)
    private String jti;

    @Column(name = "id_dispositivo", nullable = false, updatable = false, length = 64)
    private String idDispositivo;

    @Column(nullable = false, updatable = false, length = 100)
    private String navegador;

    @Column(length = 45, updatable = false)
    private String ip;

    @Column(name = "fecha_creacion", nullable = false, updatable = false)
    private LocalDateTime fechaCreacion;

    @Column(name = "ultimo_movimiento", nullable = false)
    private LocalDateTime ultimoMovimiento;

    @Column(name = "revocada_en")
    private LocalDateTime revocadaEn;

    @Column(name = "motivo_revocacion", length = 30)
    private String motivoRevocacion;

    @Column(name = "revocada_por")
    private Long revocadaPor;
}
