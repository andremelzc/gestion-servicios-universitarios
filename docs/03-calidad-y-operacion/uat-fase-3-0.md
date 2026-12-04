# UAT de la Fase 3.0: filtros de fecha y sesión única

> **Estado: verificación por API ejecutada en local el 2026-12-04; pendiente la ejecución en pantalla.** Este documento define los casos de aceptación de usuario (UAT) de las mejoras de la Fase 3.0 (issue #437). Los pasos que dependen del backend (sesión única, cierre forzado, filtros y dashboard) se verificaron por API contra un *Docker Compose* local con el perfil `demo`: [evidencia](evidencias/uat-fase-3-0/verificacion-api-local.md). Sigue **pendiente de ejecución** todo lo que se ve en pantalla (textos, atajos, avisos, capturas), la inactividad de 30 min (UAT-16) y la prueba a 375 px (UAT-17). Esa ejecución la hace una persona del equipo que no desarrolló la funcionalidad y rellena las columnas de resultado y la sección [Evidencia](#evidencia).
> Relacionados: [Estrategia de pruebas §7.2](estrategia-pruebas.md#72-pruebas-de-aceptación-de-usuario-uat) · [API REST §1.3 y §3.4](../02-diseno/api-rest.md) · [ADR-015](../02-diseno/decisiones-arquitectura.md#adr-015--zona-horaria-americalima-para-los-rangos-de-fecha) · [ADR-016](../02-diseno/decisiones-arquitectura.md#adr-016--sesión-única-por-cuenta) · colección de API en [`api-tests/`](../../api-tests/README.md) · formato previo: [UAT-09 y UAT-10](evidencia-uat-09-10.md)

## 1. Alcance y reglas de ejecución

- **Quién ejecuta:** una persona del equipo que **no desarrolló** la funcionalidad (criterio de §7.2 de la estrategia de pruebas).
- **Entorno:** *staging* o *Docker Compose* con el perfil `demo` (`DemoDataSeeder`). Anotar el entorno, el commit desplegado y el navegador al ejecutar; no se anotan aquí porque aún no hay ejecución.
- **Zona horaria:** los rangos se interpretan en hora de **Lima** (ADR-015). Los casos de "hoy" se ejecutan con la fecha real de Lima del día de ejecución.
- **Cuentas del seed demo** (dominio `@universidad.edu`, contraseña de `DEMO_USER_PASSWORD`):

| Rol | Usuario | Uso en este UAT |
|:---|:---|:---|
| Administrador | `admin.demo@` | Cierre forzado, dashboard global |
| Supervisor (área TI) | `supervisor.demo@` | Bandeja y dashboard acotados a su área |
| Técnico TI | `tecnico.ti.demo@` | Dashboard y bandeja propios |
| Estudiante 1 | `estudiante1.demo@` | Mis solicitudes |
| Estudiante 2 | `estudiante2.demo@` | Sesión única en dos navegadores (UAT-14) |
| Estudiante 3 | `estudiante3.demo@` | Cierre forzado (UAT-15) e inactividad (UAT-16) |

- **Datos del seed que importan:** unas 200 solicitudes de demostración con fecha de registro entre 1 y 90 días atrás (ninguna de **hoy**), estados repartidos de forma cíclica entre los seis, y solicitantes repartidos entre los tres estudiantes. Por eso, para probar el atajo "hoy" o "último día" hay que **registrar antes una solicitud nueva** con `estudiante1.demo@`.
- **Cómo verificar "coinciden con el seed":** no se fijan cifras exactas (dependen del día en que se levantó el *stack*). El criterio es cruzar cada resultado de pantalla con la misma consulta hecha por API (Swagger UI en `dev` o la colección Bruno) o con la base de datos, y comprobar que el conteo y los códigos coinciden.
- **Estados de resultado:** *Aprobado*, *Fallido*, *Bloqueado* o **Pendiente de ejecución** (valor inicial). Un fallo abre un *issue* con etiqueta `bug` y se enlaza en la columna de observaciones.

## 2. Resumen de casos

| ID | Caso | Rol(es) | Navegador(es) | Resultado |
|:---|:---|:---|:---|:---|
| UAT-11 | Filtros de fecha en **Mis solicitudes** | Estudiante 1 | 1 | Pendiente de ejecución |
| UAT-12 | Filtros de fecha en la **bandeja** | Supervisor, técnico | 1 | Pendiente de ejecución |
| UAT-13 | Filtros del **dashboard** y comparación con el periodo anterior | Supervisor, admin, técnico | 1 | Pendiente de ejecución |
| UAT-14 | **Sesión única** en dos navegadores | Estudiante 2 | 2 (A y B) | Pendiente de ejecución |
| UAT-15 | **Cierre forzado** por el administrador | Admin, estudiante 3 | 3 (admin, A y B) | Pendiente de ejecución |
| UAT-16 | **Inactividad** (aviso a los 28 min, cierre a los 30) | Estudiante 3 | 1 | Pendiente de ejecución |
| UAT-17 | Filtros nuevos a **375 px** | Estudiante 1, supervisor | 1 (modo móvil) | Pendiente de ejecución |

## 3. Casos

### UAT-11 · Filtros de fecha en Mis solicitudes

**Precondición:** `estudiante1.demo@` con solicitudes del seed y, para el paso 2, una solicitud registrada hoy en el propio caso.

| # | Paso | Resultado esperado | Resultado |
|:--:|:---|:---|:---|
| 1 | Iniciar sesión como `estudiante1.demo@` y abrir *Mis solicitudes*. | Lista paginada solo con sus solicitudes; sin acceso a dashboard ni bandeja. | Pendiente de ejecución |
| 2 | Registrar una solicitud nueva y volver a la lista; elegir el atajo **Último día**. | Aparece la solicitud nueva (código `SOL-AAAA-NNNN`); ninguna del seed (el seed no tiene registros de hoy). | Pendiente de ejecución |
| 3 | Elegir **Última semana** (hoy − 6 días a hoy, ADR-015). | Solo solicitudes con fecha de registro dentro de esos 7 días de Lima, ambos extremos incluidos. El conteo coincide con la misma consulta por API (`GET /solicitudes/mis-solicitudes?desde=…&hasta=…`). | Pendiente de ejecución |
| 4 | Elegir **Personalizado** con `desde` = `hasta` = un día concreto del seed. | Solo las solicitudes registradas ese día (borde inclusivo); una solicitud registrada a las 21:00 de Lima de ese día **no** aparece en el día siguiente. | Pendiente de ejecución |
| 5 | Poner `desde` posterior a `hasta`. | Mensaje de validación claro en pantalla, sin pantalla en blanco ni error genérico; no se muestran resultados erróneos. | Pendiente de ejecución |
| 6 | Combinar el periodo con **estado**, **categoría**, **prioridad** y el texto de búsqueda. | Los filtros se combinan (AND); la lista y el total se actualizan; la acción para limpiar filtros restablece la lista inicial. | Pendiente de ejecución |
| 7 | Cambiar el orden y la página. | El orden se respeta y los filtros se conservan al paginar. | Pendiente de ejecución |

### UAT-12 · Filtros de fecha en la bandeja

**Precondición:** `supervisor.demo@` (área TI) y `tecnico.ti.demo@`.

| # | Paso | Resultado esperado | Resultado |
|:--:|:---|:---|:---|
| 1 | Iniciar sesión como supervisor y abrir la bandeja. | Solo solicitudes de su área (RN-16). | Pendiente de ejecución |
| 2 | Filtrar por **fecha de registro** (`desde`/`hasta`) con la **Última semana**. | Solo registros del periodo; el total coincide con `GET /solicitudes?desde=…&hasta=…`. | Pendiente de ejecución |
| 3 | Filtrar por **fecha de resolución**, **de cierre** y **límite SLA** con rangos que existan en el seed. | Cada filtro acota por su propia fecha; se pueden combinar con el estado (por ejemplo `RESUELTA` + fecha de resolución). | Pendiente de ejecución |
| 4 | Activar **Por vencer**. | Solo solicitudes no resueltas ni cerradas cuyo límite SLA cae entre ahora y ahora + 4 h; cada fila marca que está por vencer. Si no hay ninguna en el seed, la pantalla lo dice con un estado vacío (anotar el dato y, de ser necesario, registrar una solicitud de prioridad crítica, SLA de 4 h, para forzar el caso). | Pendiente de ejecución |
| 5 | Activar **Vencidas**. | Solo solicitudes con el SLA vencido; coherente con el widget de vencidas del dashboard para el mismo periodo. | Pendiente de ejecución |
| 6 | Buscar por **nombre**, **apellido**, **"nombre apellido"** y **código institucional** del solicitante. | Cada búsqueda devuelve las solicitudes de esa persona (además de las que coinciden por código, título o descripción). | Pendiente de ejecución |
| 7 | Cerrar sesión e iniciar como `tecnico.ti.demo@`; repetir el paso 2. | Solo ve las asignadas a él, aunque el periodo sea más amplio. | Pendiente de ejecución |
| 8 | Poner `desde` posterior a `hasta` en cualquiera de los rangos. | Mensaje de validación claro. | Pendiente de ejecución |

### UAT-13 · Filtros del dashboard y comparación

**Precondición:** `supervisor.demo@`, `admin.demo@` y `tecnico.ti.demo@`.

| # | Paso | Resultado esperado | Resultado |
|:--:|:---|:---|:---|
| 1 | Iniciar sesión como supervisor y abrir el dashboard sin tocar filtros. | Periodo por defecto: del día actual de Lima − 29 días a hoy; cifras de su área. | Pendiente de ejecución |
| 2 | Cambiar a **Última semana**, **Último día** y **Personalizado**. | KPIs, gráficos por categoría, prioridad, estado y responsable, y la tendencia se actualizan con el mismo periodo. El periodo se cuenta por fecha de **registro**. | Pendiente de ejecución |
| 3 | Aplicar **categoría**, **prioridad**, **estado**, **técnico** y **solo vencidas**, solos y combinados. | Los números cambian de forma coherente; con el mismo periodo y filtros, el total de la bandeja coincide con los registrados del dashboard. | Pendiente de ejecución |
| 4 | Activar **comparar con el periodo anterior**. | Se muestran las cifras del periodo previo de igual duración (termina el día antes de `desde`) y la variación porcentual; la variación queda sin valor cuando el anterior es 0. | Pendiente de ejecución |
| 5 | Revisar **cumplimiento SLA** y **resueltas en el periodo**. | `cumplimientoSla` entre 0 y 100, vacío si no hay resueltas; coincide con el cálculo manual de la muestra (resueltas con fecha de resolución ≤ fecha límite). | Pendiente de ejecución |
| 6 | Cambiar la tendencia a **día**, **semana** y **mes**. | La serie es continua (los periodos sin solicitudes valen 0); las semanas empiezan en lunes. | Pendiente de ejecución |
| 7 | Como supervisor, intentar elegir un área distinta de la suya (si la UI lo permite) o forzarlo por URL. | Sigue acotado a su área. | Pendiente de ejecución |
| 8 | Iniciar como admin: dashboard global y filtro por área. | Sin área: global; con área: solo esa. | Pendiente de ejecución |
| 9 | Iniciar como técnico: dashboard con y sin filtro de técnico. | Solo ve lo suyo; elegir otro técnico no amplía su alcance. | Pendiente de ejecución |
| 10 | Iniciar como estudiante e intentar abrir el dashboard. | Sin acceso (403 / redirección). | Pendiente de ejecución |

### UAT-14 · Sesión única en dos navegadores

**Precondición:** dos navegadores o perfiles distintos (A y B; no basta otra pestaña ni el modo incógnito del mismo perfil, que cuenta como dispositivo nuevo pero comparte el entorno) y `estudiante2.demo@` sin sesión abierta.

| # | Paso | Resultado esperado | Resultado |
|:--:|:---|:---|:---|
| 1 | En A, iniciar sesión con `estudiante2.demo@`. | Entra a *Mis solicitudes*. | Pendiente de ejecución |
| 2 | En B, iniciar sesión con la misma cuenta. | B **no entra** y ve el mensaje de sesión activa: cuándo se inició la otra sesión y desde qué navegador, con la indicación de cerrarla allí o pedir a un administrador que la cierre (409 `sesion-activa`). | Pendiente de ejecución |
| 3 | En A, seguir navegando. | A sigue funcionando sin interrupciones. | Pendiente de ejecución |
| 4 | En A, usar **Cerrar sesión**. | A vuelve a `/login`. | Pendiente de ejecución |
| 5 | En B, iniciar sesión de nuevo. | B entra (la sesión quedó libre). | Pendiente de ejecución |
| 6 | En A, volver a iniciar sesión sin cerrar B. | A es bloqueado con el mensaje de sesión activa. | Pendiente de ejecución |
| 7 | En B, cerrar la pestaña y volver a iniciar sesión en el **mismo** navegador B. | Entra: el mismo navegador reemplaza su propia sesión (mismo id de dispositivo). | Pendiente de ejecución |
| 8 | Registrar una cuenta nueva en A y, con la misma cuenta, intentar iniciar sesión en B. | B es bloqueado (el registro también abre sesión). | Pendiente de ejecución |
| 9 | Copiar el token de A tras cerrar sesión y usarlo en una petición (por ejemplo `GET /auth/me`). | 401 con `codigo` = `sesion-revocada`. | Pendiente de ejecución |

### UAT-15 · Cierre forzado por el administrador

**Precondición:** tres ventanas: administrador (`admin.demo@`), navegador A y navegador B, ambos para `estudiante3.demo@`.

| # | Paso | Resultado esperado | Resultado |
|:--:|:---|:---|:---|
| 1 | En A, iniciar sesión con `estudiante3.demo@` y dejar abierta *Mis solicitudes*. | Sesión activa. | Pendiente de ejecución |
| 2 | En B, intentar entrar con la misma cuenta. | Bloqueado con el mensaje de sesión activa. | Pendiente de ejecución |
| 3 | Como admin, abrir la administración de usuarios. | La fila de `estudiante3.demo@` indica sesión activa y ofrece **Cerrar sesión**; la propia cuenta del admin no ofrece el botón (aviso "Es tu sesión actual"), y las cuentas sin sesión indican "Sin sesión activa". | Pendiente de ejecución |
| 4 | Pulsar **Cerrar sesión** en esa fila y confirmar. | Aviso de éxito; la fila pasa a "Sin sesión activa". | Pendiente de ejecución |
| 5 | En A, hacer cualquier acción (cambiar de pantalla o recargar). | A vuelve a `/login` con el aviso de sesión cerrada (401 `sesion-revocada`). | Pendiente de ejecución |
| 6 | En B, iniciar sesión con `estudiante3.demo@`. | B **entra**. | Pendiente de ejecución |
| 7 | Como admin, intentar cerrar de nuevo una sesión que ya no existe (recargando la lista desactualizada o por API). | 409 (no hay sesión activa), sin romper la pantalla. | Pendiente de ejecución |
| 8 | Con un usuario que no es administrador, llamar al cierre forzado por API. | 403. | Pendiente de ejecución |

### UAT-16 · Inactividad: aviso a los 28 min y cierre a los 30

**Precondición:** `estudiante3.demo@` sin sesión previa y un cronómetro. Duración aproximada: 31 min sin tocar el navegador. **Mientras dure la prueba no se debe interactuar con la pestaña** (ratón, teclado ni otras peticiones con esa cuenta).

| # | Paso | Resultado esperado | Resultado |
|:--:|:---|:---|:---|
| 1 | Iniciar sesión y anotar la hora; no volver a interactuar. | Sesión activa. | Pendiente de ejecución |
| 2 | A los **28 min**, observar la pantalla. | Diálogo "Tu sesión está por cerrarse" con cuenta regresiva y los botones **Seguir conectado** y **Cerrar sesión**. | Pendiente de ejecución |
| 3 | Pulsar **Seguir conectado**. | El diálogo se cierra y la sesión se renueva; se puede seguir trabajando. | Pendiente de ejecución |
| 4 | Repetir desde el paso 1 y, esta vez, dejar el diálogo abierto hasta los **30 min**. | La sesión se cierra, se vuelve a `/login` y se muestra el aviso de cierre por inactividad. | Pendiente de ejecución |
| 5 | Desde otro navegador, iniciar sesión con la misma cuenta. | Entra (la sesión se liberó por inactividad). | Pendiente de ejecución |
| 6 | Opcional por API: con un token de una sesión inactiva más de 30 min, llamar a `GET /auth/me`. | 401 con `codigo` = `sesion-expirada`. | Pendiente de ejecución |

### UAT-17 · Filtros nuevos a 375 px

**Precondición:** herramientas de desarrollo del navegador con ancho de **375 px** (por ejemplo iPhone SE) o un teléfono real.

| # | Paso | Resultado esperado | Resultado |
|:--:|:---|:---|:---|
| 1 | Como `estudiante1.demo@`, abrir *Mis solicitudes* a 375 px y abrir los filtros de fecha. | El selector de periodo y los campos de fecha se ven completos y se pueden operar con el dedo; **sin scroll horizontal** de la página (RNF-05). | Pendiente de ejecución |
| 2 | Aplicar y limpiar un periodo personalizado. | Los botones son alcanzables; los mensajes de validación no se cortan. | Pendiente de ejecución |
| 3 | Como supervisor, abrir la bandeja a 375 px y usar fecha de registro, por vencer y vencidas. | Filtros accesibles (plegados o apilados) sin solapamientos ni scroll horizontal; la lista sigue legible. | Pendiente de ejecución |
| 4 | Abrir el dashboard a 375 px, cambiar periodo, activar la comparación y la tendencia. | KPIs y gráficos se adaptan al ancho; los controles no se desbordan. | Pendiente de ejecución |
| 5 | Abrir el diálogo de sesión por cerrarse (si se está en UAT-16) y la pantalla de login con el mensaje de sesión activa. | Los diálogos y los avisos caben en 375 px y sus botones son alcanzables. | Pendiente de ejecución |

## Evidencia

**Sin evidencia registrada.** Ningún caso se ha ejecutado todavía.

Instrucciones para quien ejecute:

1. Guardar las capturas en `docs/03-calidad-y-operacion/evidencias/uat-fase-3-0/` con el nombre `UAT-NN-PP-descripcion.png` (`NN` = número del caso, `PP` = número del paso; por ejemplo `UAT-14-02-b-bloqueado.png`). En los casos con varios navegadores, indicar `a`, `b` o `admin` en el nombre.
2. Capturar la pantalla completa con la hora visible cuando el caso dependa del tiempo (UAT-16) y, en UAT-17, con el ancho de 375 px visible en las herramientas de desarrollo.
3. No capturar tokens ni contraseñas; en las peticiones por API, ocultar la cabecera `Authorization`.
4. Después de ejecutar, copiar a este documento: fecha, entorno, commit, navegador y persona que ejecutó (en una tabla de ejecución nueva) y reemplazar *Pendiente de ejecución* por *Aprobado*, *Fallido* o *Bloqueado* en cada paso, enlazando la captura. Los fallos abren un *issue* con etiqueta `bug`.
5. Enlazar el resultado desde el [Informe de pruebas](../INFORME_PRUEBAS.md) cuando se actualice.

### Registro de ejecución

| Caso | Fecha | Entorno y commit | Navegador | Ejecutó | Resultado global | Evidencia |
|:---|:---|:---|:---|:---|:---|:---|
| UAT-11 | 2026-12-04 | Compose local `demo`, commit `bd189ba` | API (sin navegador) | Claude Code (por encargo de `andremelzc`) | Parcial: pasos 1, 3, 4, 5 y 6 verificados por API; pantalla pendiente | [verificacion-api-local.md](evidencias/uat-fase-3-0/verificacion-api-local.md) |
| UAT-12 | 2026-12-04 | Compose local `demo`, commit `bd189ba` | API (sin navegador) | Claude Code (por encargo de `andremelzc`) | Parcial: pasos 1, 2, 5, 6, 7 y 8 verificados por API; por vencer sin casos positivos en el seed; pantalla pendiente | [verificacion-api-local.md](evidencias/uat-fase-3-0/verificacion-api-local.md) |
| UAT-13 | 2026-12-04 | Compose local `demo`, commit `bd189ba` | API (sin navegador) | Claude Code (por encargo de `andremelzc`) | Parcial: pasos 1, 3, 4 (estructura), 6 a 10 verificados por API; variación y cumplimiento de SLA sin datos en el seed; pantalla pendiente | [verificacion-api-local.md](evidencias/uat-fase-3-0/verificacion-api-local.md) |
| UAT-14 | 2026-12-04 | Compose local `demo`, commit `bd189ba` | API con dos ids de dispositivo (sin navegador) | Claude Code (por encargo de `andremelzc`) | Parcial: pasos 1 a 7 y 9 verificados por API; paso 8 (registro) y pantalla pendientes | [verificacion-api-local.md](evidencias/uat-fase-3-0/verificacion-api-local.md) |
| UAT-15 | 2026-12-04 | Compose local `demo`, commit `bd189ba` | API (sin navegador) | Claude Code (por encargo de `andremelzc`) | Parcial: pasos 1, 2, 4, 5, 6, 7 y 8 y el indicador de sesión activa verificados por API; pantalla del admin pendiente | [verificacion-api-local.md](evidencias/uat-fase-3-0/verificacion-api-local.md) |
| UAT-16 | — | — | — | — | Pendiente de ejecución | — |
| UAT-17 | — | — | — | — | Pendiente de ejecución | — |
