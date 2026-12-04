# ops/

Archivos de operación del repositorio.

| Archivo | Para qué sirve |
|:---|:---|
| `demo-local.sh` | Levanta el ambiente de demostración local con datos de ejemplo. |
| `proteccion-rama.json` | Cuerpo de la API de GitHub para reglas de protección de rama (por ejemplo `gh api -X PUT repos/<dueño>/<repo>/branches/<rama>/protection --input ops/proteccion-rama.json`). Ajusta los valores antes de aplicarlo: tal como está no exige revisiones ni *checks*. |
| `grafana/`, `prometheus/` | Configuración del *stack* de observabilidad (`docker-compose.monitoring.yml`). |
