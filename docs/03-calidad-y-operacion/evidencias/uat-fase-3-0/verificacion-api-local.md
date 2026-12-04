# Verificación por API de los casos UAT de la fase 3.0 (ejecución local)

- Fecha: 2026-12-04 (Lima)
- Entorno: Docker Compose con el perfil `demo` (`ops/demo-local.sh crear`), commit `bd189ba` de `develop`
- Cliente: script HTTP (Python `urllib`), sin interfaz gráfica. Los logins van espaciados 6,5 s por el límite de Nginx (10 por minuto)
- Ejecutó: Claude Code por encargo de `andremelzc`. No sustituye al UAT en pantalla de una persona que no desarrolló la funcionalidad
- Datos: seed demo de 28 solicitudes en total (15 en el área del supervisor, 10 de Ana, 5 asignadas al técnico). Sin tokens ni contraseñas en este archivo

| Caso | Paso | Resultado | Detalle |
|:---|:---|:---|:---|
| UAT-14 | 1 | Aprobado | login A -> 200 |
| UAT-14 | 2 | Aprobado | login B -> 409 codigo=sesion-activa navegador=Chrome en Windows inicio=si |
| UAT-14 | 3 | Aprobado | A sigue funcionando (/auth/me) -> 200 |
| UAT-14 | 4 | Aprobado | logout A -> 204 |
| UAT-14 | 5 | Aprobado | login B tras liberar -> 200 |
| UAT-14 | 6 | Aprobado | login A con B abierto -> 409 sesion-activa |
| UAT-14 | 7 | Aprobado | mismo dispositivo B reemplaza su sesion -> 200 |
| UAT-14 | 9 | Aprobado | token reemplazado -> 401 sesion-revocada |
| UAT-15 | 1 | Aprobado | login est3 en A -> 200 |
| UAT-15 | 2 | Aprobado | est3 en B bloqueado -> 409 |
| UAT-15 | 3 | Aprobado | lista admin: estudiante3 sesionActiva=True |
| UAT-15 | 3.1 | Aprobado | GET sesion -> 200 activa=True navegador=Chrome en Windows |
| UAT-15 | 4 | Aprobado | DELETE sesion -> 204 |
| UAT-15 | 5 | Aprobado | A tras cierre forzado -> 401 sesion-revocada |
| UAT-15 | 6 | Aprobado | est3 entra en B -> 200 |
| UAT-15 | 7 | Aprobado | cerrar sesion inexistente -> 409 |
| UAT-15 | 8 | Aprobado | supervisor (no admin) intenta el cierre forzado -> 403 |
| UAT-11 | 1 | Aprobado | mis solicitudes -> 200, total=10 |
| UAT-11 | 1.1 | Aprobado | estudiante sin dashboard -> 403 |
| UAT-11 | 3 | Aprobado | ultimo mes Lima: API=10 calculo independiente=10 |
| UAT-11 | 4 | Aprobado | un solo dia 2026-12-02: API=1 calculo=1 |
| UAT-11 | 5 | Aprobado | desde>hasta -> 400 |
| UAT-11 | 6 | Aprobado | filtro estado=REGISTRADA: API=5 calculo=5 |
| UAT-12 | 1 | Aprobado | bandeja supervisor -> 200, total=15 |
| UAT-12 | 2 | Aprobado | registro ultimo mes: API=15 calculo=15 |
| UAT-12 | 4 | Aprobado | porVencer -> 200, total=0 (todos con porVencer=true: True) |
| UAT-12 | 5 | Aprobado | vencidas -> 200, total=14 |
| UAT-12 | 6 | No concluyente | busqueda por solicitante 'estudiante1' -> 200, total=0 (el seed no usa ese texto; ver comprobaciones adicionales, donde la búsqueda por nombre y código sí devuelve resultados) |
| UAT-12 | 8 | Aprobado | desde>hasta -> 400 |
| UAT-12 | 7 | Aprobado | tecnico ve 5 (<= supervisor 15) |
| UAT-13 | 1 | Aprobado | kpis supervisor default: desde=2026-11-05T00:00:00-05:00 hasta=2026-12-04T23:59:59-05:00 |
| UAT-13 | 4 | Aprobado | comparar: anterior=si variacion={'registradas': None, 'pendientes': None, 'atendidas': None, 'mttrHoras': None, 'vencidas': None, 'resueltasEnPeriodo': None} |
| UAT-13 | 5 | Aprobado | cumplimientoSla=None resueltasEnPeriodo=0 |
| UAT-13 | 4.1 | Aprobado | sin comparar: anterior y variacion nulos |
| UAT-13 | 6-dia | Aprobado | tendencia dia: 200, 30 buckets, suma=15 |
| UAT-13 | 6-semana | Aprobado | tendencia semana: 200, 5 buckets, suma=15 |
| UAT-13 | 6-mes | Aprobado | tendencia mes: 200, 2 buckets, suma=15 |
| UAT-13 | 6-x | Aprobado | granularidad invalida -> 400 |
| UAT-13 | 7 | Aprobado | supervisor con idArea ajeno: 15 vs 15 (acotado a su area) |
| UAT-13 | 3 | Aprobado | soloVencidas: 14 <= 15 |
| UAT-13 | 8 | Aprobado | admin global=28 >= supervisor=15 |
| UAT-13 | 9 | Aprobado | tecnico con idTecnico ajeno: 5 vs 5 (se ignora) |
| UAT-13 | 10 | Aprobado | estudiante en dashboard -> 403 |
| #418 | 1 | Aprobado | sin token -> 401 traceId=si |
| #418 | 2 | Aprobado | ruta inexistente -> 404 |
| #418 | 3 | No concluyente | DELETE /catalogos/categorias -> 404 (la ruta no existe; el 405 se comprobó en la segunda corrida) |

## Comprobaciones adicionales (segunda corrida)

| Comprobación | Resultado |
|:---|:---|
| Bandeja del supervisor, `q=Ana`, `q=Diego`, `q=Camila` | 5 resultados cada una (solicitante por nombre) |
| `q=Ana Estudiante` (nombre y apellido) | 5 resultados |
| `q=DEMO-EST-001`, `q=DEMO-EST-002` (código institucional) | 5 resultados cada una |
| `q=Estudiante` (apellido común) | 15 resultados, igual al total sin filtro |
| `q=no-existe-zzz` | 0 resultados |
| `DELETE /solicitudes/mis-solicitudes` (método no soportado) | 405 |

## Lo que esta verificación no cubre

- Nada de lo que se ve en pantalla: textos, atajos de periodo, chips, aviso de inactividad, diálogo de cierre forzado, capturas, ni la prueba a 375 px (el control del navegador no estuvo disponible en esta sesión).
- La variación porcentual de la comparación salió vacía (`null`) en todos los campos porque el periodo anterior del seed no tiene solicitudes; el cálculo con valores no se ejercitó aquí (lo cubren los tests de integración del dashboard).
- `cumplimientoSla` salió vacío y `resueltasEnPeriodo` en 0: el seed no tiene solicitudes resueltas en el periodo.
- Por vencer devolvió 0 solicitudes: no hay ninguna con el límite SLA en las próximas 4 h. Solo se verificó que todas las devueltas (ninguna) cumplieran el criterio; el caso positivo queda pendiente (registrar una de prioridad crítica).
- Inactividad de 30 min (UAT-16): no ejecutada.
