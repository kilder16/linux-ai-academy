# Proyecto Final - Nivel 4: Plataforma multi-modelo de IA para SEDAPAL

> El proyecto que justifica el viaje completo: una plataforma productiva
> con autenticacion, observabilidad, backups, hardening y CI/CD.
> Algo que SI puedes presentar a Victor Guevara como propuesta real.

**Tiempo estimado:** 2-3 semanas (es un proyecto multi-fase, no un fin de semana).
**Pre-requisito:** todos los modulos del Nivel 4 completados, mas el proyecto del Nivel 3.

---

## Vision

Una API tipo OpenAI que sirve 3+ modelos locales, con autenticacion JWT,
observabilidad completa (Prometheus + Loki + Alertmanager), backups
diarios automaticos a un destino offsite, hardening de seguridad, y
deploy automatizado via git push.

## Arquitectura

```
                  Internet/LAN privada
                         |
                         v HTTPS
              +---------------------+
              |   caddy + auth       |
              |   (oauth2-proxy)     |
              +---------+-----------+
                        |
                        v JWT verified
              +---------------------+
              |   LiteLLM (gateway   |
              |   + rate limit)      |
              +---+----+----+-------+
                  |    |    |
       +----------+    |    +----------+
       v               v               v
  +---------+    +---------+    +-------------+
  |  ollama |    |  vllm   |    |  qdrant     |
  |  (Llama)|    |  (Mist) |    |  (vectors)  |
  +---------+    +---------+    +-------------+

  Telemetria: prometheus, loki, alertmanager, grafana
  Backups:    restic con timer systemd, repo S3-compat
  Hardening:  SELinux enforcing, fail2ban, SSH puerto custom
  CI/CD:      GitHub Actions -> SSH -> docker compose pull && up -d
```

---

## Requisitos detallados

1. **Tres modelos minimo** servidos a traves de la misma URL:
   - Llama 3.1 8B en Ollama (chat general)
   - Mistral 7B en vLLM (alto throughput)
   - nomic-embed-text en Ollama (embeddings)

2. **Autenticacion JWT**: cualquier request a `/api/*` debe pasar por
   oauth2-proxy o equivalente (puede usar Keycloak local, Auth0, o
   un JWT issuer simple).

3. **Rate limiting**: en LiteLLM o Caddy. Por ejemplo: 100 req/min por usuario.

4. **Observabilidad**:
   - Prometheus colecta metricas de api, ollama, vllm, qdrant, GPU.
   - Loki recibe logs de TODOS los contenedores via driver loki.
   - Alertmanager con 5 reglas activas:
     - GPU temperatura > 85C
     - API error rate > 5% en 10 min
     - Disco > 85% lleno
     - OOM kill detectado
     - Sin requests en 1h (servicio caido?)
   - Grafana con dashboards: NVIDIA, API health, Logs queries.

5. **Backups**:
   - Repo restic en S3-compatible (MinIO en otra maquina, o un bucket
     de Cloudflare R2).
   - Timer systemd diario que respalda volumes de docker.
   - Politica `--keep-daily 7 --keep-weekly 4 --keep-monthly 6`.
   - Restore de prueba documentado.

6. **Hardening**:
   - `getenforce` -> Enforcing (SELinux).
   - SSH cambiado de puerto, root login no permitido, solo claves.
   - fail2ban con jail SSH.
   - firewalld restrictivo: solo HTTPS y el puerto SSH custom expuestos.

7. **CI/CD**:
   - Repo GitHub con workflow que:
     a) Builda imagen de la API.
     b) Pushea a ghcr.io con tag = sha del commit.
     c) SSH al host y hace `docker compose pull && up -d`.
   - Tiempo total git push -> servicio nuevo: < 5 min.

8. **Runbook**:
   - Documento markdown con al menos:
     - Como rotar secrets de DB y API keys.
     - Como restaurar de backup en caso de corrupcion.
     - Como reaccionar a cada alerta (replay procedural).
     - Como hacer rollback de un deploy.

---

## Fases de implementacion sugeridas

### Fase 1: Stack base (semana 1)

- Copia el stack del Nivel 3.
- Anade vLLM como segundo motor de inferencia.
- Verifica que LiteLLM rutea a Ollama y vLLM segun el modelo pedido.

### Fase 2: Auth + rate limit (semana 1)

- Anade oauth2-proxy delante de Caddy o como middleware.
- Configura un IdP (Keycloak local es lo mas simple).
- Configura rate limiting en LiteLLM.

### Fase 3: Observabilidad (semana 2)

- Anade Loki + Promtail.
- Cambia `logging:` de cada servicio a driver loki.
- Define las 5 reglas de Prometheus + Alertmanager.
- Crea dashboards en Grafana.

### Fase 4: Backups (semana 2)

- Configura un MinIO en otra maquina, o usa Cloudflare R2.
- Script restic + systemd timer.
- Prueba un restore.

### Fase 5: Hardening (semana 3)

- SELinux enforcing.
- SSH hardening.
- fail2ban.
- firewalld restrictivo.

### Fase 6: CI/CD (semana 3)

- Repo GitHub con codigo de la API.
- Workflow .github/workflows/deploy.yml.
- Secrets: ROCKY_HOST, ROCKY_USER, ROCKY_SSH_KEY.

### Fase 7: Runbook (final)

- Markdown con todos los procedimientos.
- Probar al menos un escenario: simular alerta, ejecutar runbook, verificar.

---

## Checklist de validacion

- [ ] 3+ modelos accesibles via la misma URL gateway.
- [ ] JWT requerido en todos los endpoints `/api/*`.
- [ ] Rate limit configurado y verificado (request 101 falla con 429).
- [ ] Prometheus colecta metricas de TODOS los servicios.
- [ ] Loki recibe logs de TODOS los contenedores.
- [ ] 5 reglas de alerta activas, al menos 1 disparada en prueba.
- [ ] Restic hace backup diario via systemd timer; restore de prueba exitoso.
- [ ] `getenforce` devuelve Enforcing.
- [ ] fail2ban tiene jails activos.
- [ ] SSH cambiado de puerto, root login deshabilitado.
- [ ] firewalld bloquea todo salvo HTTPS y SSH custom port.
- [ ] git push a main desencadena deploy automatico < 5 min.
- [ ] Runbook escrito y probado en al menos un escenario.

---

## Documentos a entregar

Cuando todo este OK, deberias tener:
- `compose.yaml` final (>50 lineas, > 8 servicios).
- `.github/workflows/deploy.yml`.
- `runbook.md` con los procedimientos.
- Un README del proyecto (este archivo, completado con tus decisiones).
- Capturas de Grafana en estado normal y con alerta activa.
- Ejemplo de un restore exitoso (timestamps, comandos).

Esto es lo que llevas a la presentacion con Victor Guevara.

---

## Cuando este OK

Marca completado el ejercicio en la leccion 4.7.1. Has terminado el
camino de KOLH Academy. Felicidades.
