# ops/

Archivos de operación del repositorio.

| Archivo | Para qué sirve |
|:---|:---|
| `demo-local.sh` | Crea, consulta y elimina un ambiente de demostración local (`sh ops/demo-local.sh {crear, estado o eliminar} demo191-NOMBRE`). |
| `proteccion-rama.json` | Cuerpo de la API de GitHub para reglas de protección de rama (por ejemplo `gh api -X PUT repos/<dueño>/<repo>/branches/<rama>/protection --input ops/proteccion-rama.json`). Ajusta los valores antes de aplicarlo: tal como está no exige revisiones ni *checks*. |
| `grafana/`, `prometheus/` | Configuración del *stack* de observabilidad (`docker-compose.monitoring.yml`). |
