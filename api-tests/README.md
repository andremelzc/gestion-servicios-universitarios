# Colección de API (Bruno)

Colección de [Bruno](https://www.usebruno.com/) para la API de GISU. Se ejecuta en CI (`.github/workflows/ci.yml`, job `api-collection-test`) con Bruno CLI contra el *stack* de Docker Compose con el perfil `demo`:

```bash
cd api-tests
npx -y @usebruno/cli run 06-fase-3-0 --env dev
```

Los ambientes están en `environments/` (`ci`, `dev`, `staging`). Los usuarios son los del seed demo (`*.demo@universidad.edu`, contraseña en `DEMO_USER_PASSWORD`).

## Cómo se obtienen los tokens

Cada petición de inicio de sesión guarda el token en una variable (`token` en las carpetas `01` a `05`) y las peticiones siguientes lo envían como `Bearer`. Desde la sesión única por cuenta ([ADR-016](../docs/02-diseno/decisiones-arquitectura.md#adr-016--sesión-única-por-cuenta)) un segundo login de la misma cuenta desde **otro dispositivo** responde `409 sesion-activa`, por eso todos los logins envían un `idDispositivo` fijo (`bruno-ci-<rol>`): repetir la colección o volver a iniciar sesión con la misma cuenta reemplaza su propia sesión en lugar de fallar.

## Carpeta `06-fase-3-0` (Fase 3.0)

Casos nuevos con aserciones (`tests`). Debe ejecutarse **al final** de la colección completa: vuelve a iniciar sesión con admin, supervisor, técnico y estudiante 1 (mismo `idDispositivo`, así que reemplaza las sesiones anteriores y los tokens de las carpetas previas dejan de servir) y guarda sus tokens en variables propias (`tokenAdmin`, `tokenSup`, `tokenTec`, `tokenEst`) para no pisar `token`.

| Grupo | Casos |
|:---|:---|
| Mis solicitudes | Rango de fechas válido (cada elemento dentro del rango en hora de Lima), `desde > hasta` → 400, formato inválido → 400, `desde` mañana sin resultados, filtros de categoría y prioridad con `porVencer` en cada elemento. |
| Bandeja | Rango de registro, `desde > hasta` → 400, rango por límite SLA, `porVencer=true` (no resueltas ni cerradas), búsqueda por solicitante, estudiante → 403. |
| Dashboard por rol | KPIs con y sin `comparar`, técnico con `idTecnico` ajeno (se ignora), supervisor con `idArea` ajeno (se ignora), filtros combinados como admin, `estado` desconocido → 400, `desde > hasta` → 400, estudiante → 403, tendencia por día (serie continua), semana (lunes) y mes (día 1). |
| Sesión única | Sin token → 401 RFC 7807; login desde dispositivo A, segundo login desde B → 409 `sesion-activa` (con `inicioSesion` y `navegador`), el token A sigue vigente, `logout` → 204, el token A recibe 401 `sesion-revocada`, B puede entrar. |
| Cierre forzado | El admin consulta la sesión, la cierra (204), el token del usuario recibe 401 `sesion-revocada`, un segundo cierre → 409, usuario inexistente → 404, un supervisor → 403, y otro dispositivo puede entrar. |

**Usuarios dedicados.** `logout` y el cierre forzado revocan el token de la cuenta afectada, así que los casos de sesión usan `estudiante2.demo` (409 y logout) y `estudiante3.demo` (cierre forzado), que ninguna otra carpeta utiliza, y cierran sesión al terminar para dejar la cuenta libre. No uses esas cuentas en otras carpetas.

**Datos del seed.** Los casos no dependen de conteos exactos: comprueban propiedades (todos los elementos dentro del rango, tipos, códigos HTTP), porque las fechas del seed dependen del día en que se levantó el *stack*.

## Caso manual: sesión que expira por inactividad (401 `sesion-expirada`)

No está automatizado: exige **30 minutos** sin peticiones (`app.sesion.inactividad-minutos`) y no conviene esperar ese tiempo en CI. Se verifica a mano (o con el caso 28/30 min de [UAT Fase 3.0](../docs/03-calidad-y-operacion/uat-fase-3-0.md)):

1. Inicia sesión (`POST /auth/login`, con un `idDispositivo`) y guarda el token.
2. `GET /auth/me` con el token: 200.
3. Espera más de 30 min sin enviar ninguna petición con ese token.
4. `GET /auth/me` de nuevo: debe responder **401** con `codigo` = `sesion-expirada`.
5. `POST /auth/login` desde otro `idDispositivo`: debe responder 200 (la sesión quedó libre).

La cobertura automática de esta regla está en las pruebas del backend (`SesionUnicaIT#inactividadExpiraLaSesion`), no en esta colección.

## Pendientes conocidos

- Las aserciones de la carpeta `06-fase-3-0` están escritas pero **no se han ejecutado** contra un backend con los cambios de la Fase 3.0; falta la primera corrida en CI.
- El workflow `cd-staging.yml` solo ejecuta `01-auth` como *smoke test*; para correr `06-fase-3-0` contra *staging* hay que añadirla a ese comando (los casos están pensados para el seed demo).
