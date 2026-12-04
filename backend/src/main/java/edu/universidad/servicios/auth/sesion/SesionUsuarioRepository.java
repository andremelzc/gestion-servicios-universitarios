package edu.universidad.servicios.auth.sesion;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SesionUsuarioRepository extends JpaRepository<SesionUsuario, Long> {

    Optional<SesionUsuario> findByJti(String jti);

    Optional<SesionUsuario> findByIdUsuarioAndRevocadaEnIsNull(Long idUsuario);

    /** Sesión viva y no vencida por inactividad ni por tope absoluto. */
    @Query("""
            select s from SesionUsuario s
            where s.idUsuario = :idUsuario and s.revocadaEn is null
              and s.ultimoMovimiento > :limiteInactividad and s.fechaCreacion > :limiteTope
            """)
    Optional<SesionUsuario> findVigente(@Param("idUsuario") Long idUsuario,
                                        @Param("limiteInactividad") LocalDateTime limiteInactividad,
                                        @Param("limiteTope") LocalDateTime limiteTope);

    @Query("""
            select s.idUsuario from SesionUsuario s
            where s.idUsuario in :ids and s.revocadaEn is null
              and s.ultimoMovimiento > :limiteInactividad and s.fechaCreacion > :limiteTope
            """)
    List<Long> idsConSesionVigente(@Param("ids") Collection<Long> ids,
                                   @Param("limiteInactividad") LocalDateTime limiteInactividad,
                                   @Param("limiteTope") LocalDateTime limiteTope);

    /** Revoca la sesión si sigue viva. Devuelve las filas afectadas (0 o 1). */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update SesionUsuario s set s.revocadaEn = :ahora, s.motivoRevocacion = :motivo,
                   s.revocadaPor = :por
            where s.id = :id and s.revocadaEn is null
            """)
    int revocar(@Param("id") Long id, @Param("ahora") LocalDateTime ahora,
                @Param("motivo") String motivo, @Param("por") Long por);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update SesionUsuario s set s.revocadaEn = :ahora, s.motivoRevocacion = :motivo,
                   s.revocadaPor = :por
            where s.idUsuario = :idUsuario and s.revocadaEn is null
            """)
    int revocarVigenteDeUsuario(@Param("idUsuario") Long idUsuario, @Param("ahora") LocalDateTime ahora,
                                @Param("motivo") String motivo, @Param("por") Long por);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update SesionUsuario s set s.ultimoMovimiento = :ahora where s.id = :id and s.revocadaEn is null")
    int actualizarMovimiento(@Param("id") Long id, @Param("ahora") LocalDateTime ahora);
}
