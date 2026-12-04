# Usabilidad de los filtros y del dashboard: guion y protocolo

> **Estado: protocolo preparado, sin ejecutar.** Este documento define el guion y el protocolo de las pruebas de usabilidad de los filtros de fecha y del dashboard de la Fase 3.0 (issue #438). **No hay participantes, tiempos, resultados ni hallazgos registrados**: todas las secciones de resultados están marcadas como pendientes y se rellenan solo después de las sesiones reales.
> Relacionados: [UX/UI §7 (heurísticas, protocolo y SUS)](../01-definicion/ux-ui-prototipo.md#7-evaluación-de-usabilidad) · [revisión heurística y prueba informal](../01-definicion/revision-heuristica.md) · [UAT Fase 3.0](uat-fase-3-0.md) · [ADR-015](../02-diseno/decisiones-arquitectura.md#adr-015--zona-horaria-americalima-para-los-rangos-de-fecha) · [Estrategia de pruebas §7.3](estrategia-pruebas.md#73-pruebas-con-usuarios-usabilidad)

## 1. Objetivo y relación con el issue #182

- **Objetivo:** comprobar con personas reales que los filtros nuevos (periodo por fecha, por vencer, vencidas, comparación con el periodo anterior) y el dashboard se entienden sin instrucciones, y corregir lo que confunda antes de dar por buenas las mejoras (RNF-05).
- **Relación con #182:** el issue #182 cubre las pruebas de usabilidad generales con cuestionario **SUS** (≥ 70, ≥ 5 participantes; ver [UX/UI §7.2](../01-definicion/ux-ui-prototipo.md#72-pruebas-con-usuarios)). Esta prueba **la complementa, no la reemplaza**: aquí el foco son las tareas nuevas de la Fase 3.0. Al momento de escribir este documento no hay un informe SUS publicado en el repositorio, así que no se citan sus resultados. Si ambas pruebas se hacen en las mismas sesiones, se puede aplicar el SUS al final de la sesión y reportarlo en el informe de #182, y las tareas de este documento en el de #438. Las tareas T1 a T6 de UX/UI §7.2 no se repiten aquí.
- **Dependencia:** conviene ejecutarla después del UAT ([UAT Fase 3.0](uat-fase-3-0.md)), para no gastar sesiones con defectos funcionales ya conocidos.

## 2. Participantes

| Aspecto | Definición |
|:---|:---|
| **Cantidad** | **≥ 5 personas** ajenas al equipo de desarrollo. |
| **Roles** | **Al menos 2 roles distintos** de los que usan estas pantallas: estudiante (tarea 1), supervisor o técnico (tarea 2) y supervisor o administrador (tarea 3). Distribución sugerida: 2 a 3 estudiantes, 1 a 2 supervisores o docentes, 1 técnico o administrativo. Cada persona hace las tareas de su rol. |
| **Reclutamiento** | Personas que usarían el sistema o se le parecen; sin conocimiento previo de las pantallas nuevas. |
| **Consentimiento** | Se explica que se evalúa el sistema, no a la persona; participación voluntaria; no se registran datos personales (solo un código `P1`, `P2`…, el rol y la experiencia previa). |

## 3. Entorno y preparación

- *Staging* o *Docker Compose* con el perfil `demo` y los datos del seed (unas 200 solicitudes con fecha de registro en los últimos 90 días; ninguna de hoy).
- **Datos que la tarea necesita:** para la tarea 2 debe existir al menos una solicitud no resuelta con límite SLA hoy (si no la hay, preparar una antes de la sesión, por ejemplo registrando una de prioridad crítica); para la tarea 3, al menos una solicitud resuelta en el mes en curso. Anotar cómo se prepararon los datos.
- Cuentas de seed: `estudiante1.demo@`, `supervisor.demo@`, `tecnico.ti.demo@`, `admin.demo@`. **Una cuenta por persona a la vez** (sesión única, ADR-016): coordinar las sesiones para que dos participantes no usen la misma cuenta al mismo tiempo, o se bloquearán entre sí.
- Navegador de escritorio en pantalla de 1280 px; opcionalmente una ronda en móvil de 375 px.
- Cronómetro, hoja de observación (§6) y grabación de pantalla solo con consentimiento.

## 4. Método

- Pensar en voz alta; un **moderador** que lee la tarea y un **observador** que registra; sesión de 20 a 30 min; sin ayuda salvo bloqueo.
- Se lee la tarea **sin dar instrucciones de clics** ni nombrar los filtros.
- El tiempo corre desde que se lee la tarea hasta que la persona dice la respuesta o se rinde. Se corta una tarea a los **3 min** y se marca *no completada*.
- Orden de las tareas rotado entre participantes del mismo rol cuando haya más de uno.
- Al final, 3 preguntas abiertas: qué fue lo más confuso, qué esperaba encontrar y no vio, qué cambiaría. Opcional: SUS (ver §1).

## 5. Tareas

| # | Rol | Tarea (texto que se lee) | Éxito si… | Meta propuesta (a validar con los datos reales) |
|:-:|:---|:---|:---|:---:|
| **TF-1** | Estudiante | "Quieres revisar lo que has reportado en la última semana. Muéstrame esas solicitudes." | Llega a *Mis solicitudes* con el periodo de la última semana (hoy − 6 días a hoy, ADR-015) y lee correctamente cuántas hay o cuáles son. | ≤ 30 s, ≤ 4 clics |
| **TF-2** | Supervisor o técnico | "Necesitas saber qué solicitudes se vencen hoy. Encuéntralas." | Obtiene la lista de solicitudes no cerradas con límite SLA de hoy o por vencer (por el filtro de por vencer o por el rango de límite SLA) y nombra al menos una o dice que no hay ninguna. | ≤ 45 s, ≤ 5 clics |
| **TF-3** | Supervisor o administrador | "Quieres saber cuántas solicitudes se resolvieron este mes. Dime la cifra." | Lee la cifra de resueltas del periodo correcto en el dashboard (o la obtiene con el filtro equivalente) y la dice. | ≤ 60 s, ≤ 5 clics |

**Notas para el observador:**

- **TF-1:** observar si la persona encuentra el selector de periodo sin ayuda y si el atajo "Última semana" coincide con lo que ella entiende por "última semana" (7 días de calendario contando hoy).
- **TF-2:** observar si diferencia **por vencer** (en las próximas 4 h) de **vencidas** (ya pasaron) y de **límite SLA hoy**; es un punto de posible confusión de terminología.
- **TF-3:** observar si interpreta "este mes" como mes calendario o como "últimos 30 días" (el atajo del selector es *Último mes* = hoy − 29 días, no el mes calendario) y si el periodo mostrado deja claro qué se está contando (registradas en el periodo frente a resueltas en el periodo). Anotar si la cifra que lee es la de `resueltasEnPeriodo` o la de "atendidas".

## 6. Qué se registra

Por cada participante y tarea:

- **Éxito:** `Sí`, `Con ayuda` (el moderador intervino) o `No` (no la completó o la respuesta fue incorrecta).
- **Tiempo** en segundos.
- **Errores:** conteo y descripción (clic en un control equivocado, filtro mal elegido, lectura errónea de la cifra, vuelta atrás).
- **Observaciones cualitativas:** frases textuales, dudas, gestos de confusión.
- **Clics aproximados**, si se puede contar.

Métricas agregadas al final: tasa de éxito por tarea (éxito sin ayuda / participantes que la intentaron), mediana de tiempo, errores totales por tarea. Los datos se registran sin nombres.

## 7. Revisión con las heurísticas de Nielsen

Después de las sesiones, el equipo clasifica cada problema observado según la heurística que viola, con la escala de severidad de la [revisión heurística](../01-definicion/revision-heuristica.md) (cosmético, menor, mayor, bloqueante). Puntos de partida para cada heurística, aplicados a estas pantallas:

| # | Heurística | Qué mirar en filtros y dashboard |
|:-:|:---|:---|
| 1 | Visibilidad del estado del sistema | ¿Se ve qué periodo y qué filtros están activos? ¿Hay indicador de carga y de "sin resultados"? |
| 2 | Coincidencia con el mundo real | ¿"Última semana", "por vencer", "vencidas" y "cumplimiento SLA" se entienden sin jerga? |
| 3 | Control y libertad | ¿Se pueden limpiar y quitar filtros de uno en uno? ¿Se vuelve fácil al estado inicial? |
| 4 | Consistencia y estándares | ¿El selector de periodo funciona igual en las tres pantallas? |
| 5 | Prevención de errores | ¿Se evita `desde` posterior a `hasta`? ¿Se avisa antes de mostrar resultados vacíos por una combinación imposible? |
| 6 | Reconocer antes que recordar | ¿Los filtros disponibles están a la vista con etiqueta, sin tener que recordarlos? |
| 7 | Flexibilidad y eficiencia | ¿Los atajos (último día, semana, mes) acortan las tareas frecuentes? |
| 8 | Diseño estético y minimalista | ¿El panel de filtros y el dashboard muestran solo lo necesario? ¿La comparación con el periodo anterior es legible? |
| 9 | Ayudar a reconocer y recuperar errores | ¿El mensaje de fecha inválida dice qué corregir? |
| 10 | Ayuda y documentación | ¿Hay texto de ayuda donde la definición no es obvia (por ejemplo, qué significa por vencer o cumplimiento SLA)? |

## 8. Resultados

> **Pendiente de ejecución.** No se ha realizado ninguna sesión. Las tablas siguientes son plantillas vacías; no contienen datos reales ni de ejemplo.

### 8.1 Datos de la ejecución

| Campo | Valor |
|:---|:---|
| Fechas de las sesiones | Pendiente de ejecución |
| Entorno y commit | Pendiente de ejecución |
| Moderador / observador | Pendiente de ejecución |
| Número de participantes y roles | Pendiente de ejecución (mínimo 5 y 2 roles) |

### 8.2 Resultados por participante y tarea

| Participante | Rol | Tarea | Éxito (Sí / Con ayuda / No) | Tiempo (s) | Errores | Observaciones |
|:---|:---|:---|:---:|:---:|:---:|:---|
| P1 | Pendiente | TF-1 | Pendiente | Pendiente | Pendiente | Pendiente |
| P2 | Pendiente | TF-1 | Pendiente | Pendiente | Pendiente | Pendiente |
| P3 | Pendiente | TF-2 | Pendiente | Pendiente | Pendiente | Pendiente |
| P4 | Pendiente | TF-2 | Pendiente | Pendiente | Pendiente | Pendiente |
| P5 | Pendiente | TF-3 | Pendiente | Pendiente | Pendiente | Pendiente |

*(Añadir filas según los participantes reales.)*

### 8.3 Resumen por tarea

| Tarea | Participantes | Tasa de éxito | Mediana de tiempo | Errores totales | ¿Cumple la meta? |
|:---|:---:|:---:|:---:|:---:|:---:|
| TF-1 Ver mis solicitudes de la última semana | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente |
| TF-2 Encontrar lo que vence hoy | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente |
| TF-3 Ver cuántas solicitudes se resolvieron este mes | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente |

### 8.4 Hallazgos

Cada problema encontrado se registra como *issue* (etiqueta `UX`) o, si se decide no corregirlo, como hallazgo documentado con su justificación.

| ID | Tarea | Descripción del problema | Heurística (1 a 10) | Severidad | Pantalla | Evidencia | Acción propuesta | Issue o decisión |
|:---|:---:|:---|:---:|:---:|:---|:---|:---|:---|
| H-01 | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente |

*(No hay hallazgos registrados. Añadir una fila por problema, con ID correlativo `H-NN`.)*

### 8.5 Conclusión

Pendiente de ejecución. Los hallazgos *mayores* y *bloqueantes* deben corregirse antes del Release Candidate; se resumirán en la sección correspondiente del [informe de pruebas](estrategia-pruebas.md#13-informe-de-pruebas-entregable).
