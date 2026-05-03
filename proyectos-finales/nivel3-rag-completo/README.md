# Proyecto Final - Nivel 3: RAG Completo en Rocky

> Despliega un chatbot RAG accesible desde tu LAN con HTTPS. Todo el stack
> orquestado por compose, monitoring incluido. Es la prueba viva de que
> puedes operar IA local en SEDAPAL.

**Tiempo estimado:** 4-8 horas (depende de cuanto tarden las descargas y de tu hardware).
**Pre-requisito:** Nivel 3 modulos 3.1-3.6 completados. GPU NVIDIA funcional con
nvidia-container-toolkit verificado (`docker run --rm --gpus all nvidia/cuda:12.4.1-base-ubi9 nvidia-smi`).

---

## Arquitectura

```
[Cliente LAN]
     |
     v HTTPS (Caddy / tls internal)
+------------------------------------+
|              caddy                  |
+------+------------+-----------------+
       |            |
       v            v
+------------+  +-----------------+
|   Open     |  |   prometheus    |
|   WebUI    |  |   grafana       |
+-----+------+  +--------+--------+
      |                  ^
      v                  |
+--------------+    +-----------+
|   LiteLLM    |    | nvidia-   |
|  (gateway)   |    |  exporter |
+------+-------+    +-----------+
       |
       v
+--------------+    +--------------+
|   ollama     |--->|   qdrant     |
|  (LLM/embed) |    |  (vectores)  |
+--------------+    +--------------+
```

Servicios:
- **caddy**: HTTPS automatico, reverse proxy.
- **open-webui**: frontend tipo ChatGPT con soporte RAG nativo.
- **litellm**: gateway compatible OpenAI-API, rutea a Ollama.
- **ollama**: sirve un LLM (Llama 3.1 8B) + un modelo de embeddings (nomic-embed-text).
- **qdrant**: base vectorial.
- **prometheus**, **grafana**, **nvidia-exporter**: observabilidad.

---

## Pre-requisitos verificables

Antes de empezar, todo esto debe funcionar:

```bash
# GPU visible al host
nvidia-smi

# GPU visible a Docker
docker run --rm --gpus all nvidia/cuda:12.4.1-base-ubi9 nvidia-smi

# Docker compose v2
docker compose version
```

---

## Estructura

```
rag-stack/
├── compose.yaml
├── .env
├── Caddyfile
├── litellm/
│   └── config.yaml
├── prometheus/
│   └── prometheus.yml
└── grafana/
    └── provisioning/
        ├── datasources/datasource.yml
        └── dashboards/dashboard.yml
```

---

## compose.yaml (resumen)

```yaml
services:
  caddy:
    image: caddy:2.8
    ports: ["443:443", "80:80"]
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy-data:/data
    networks: [front, back]
    restart: unless-stopped

  open-webui:
    image: ghcr.io/open-webui/open-webui:main
    environment:
      OLLAMA_BASE_URL: http://ollama:11434
      OPENAI_API_BASE_URL: http://litellm:4000/v1
      OPENAI_API_KEY: sk-anykey
      VECTOR_DB: qdrant
      QDRANT_URI: http://qdrant:6333
    volumes: [openwebui:/app/backend/data]
    networks: [back]
    depends_on: [ollama, qdrant]
    restart: unless-stopped

  litellm:
    image: ghcr.io/berriai/litellm:main-stable
    command: --config /app/config.yaml
    volumes: [./litellm/config.yaml:/app/config.yaml:ro]
    networks: [back]
    depends_on: [ollama]
    restart: unless-stopped

  ollama:
    image: ollama/ollama
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: all
              capabilities: [gpu]
    volumes: [ollama:/root/.ollama]
    networks: [back]
    restart: unless-stopped

  qdrant:
    image: qdrant/qdrant
    volumes: [qdrant:/qdrant/storage]
    networks: [back]
    restart: unless-stopped

  prometheus:
    image: prom/prometheus
    volumes: [./prometheus/prometheus.yml:/etc/prometheus/prometheus.yml:ro]
    networks: [back]
    restart: unless-stopped

  grafana:
    image: grafana/grafana
    environment:
      GF_SECURITY_ADMIN_PASSWORD: ${GF_PASS}
    volumes:
      - grafana:/var/lib/grafana
      - ./grafana/provisioning:/etc/grafana/provisioning:ro
    networks: [back]
    depends_on: [prometheus]
    restart: unless-stopped

  nvidia-exporter:
    image: utkuozdemir/nvidia_gpu_exporter:1.2.1
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: all
              capabilities: [gpu]
    networks: [back]
    restart: unless-stopped

volumes:
  openwebui: {}
  ollama: {}
  qdrant: {}
  grafana: {}
  caddy-data: {}

networks:
  front: {}
  back: {}
```

## Caddyfile

```
ai.kolh.local {
    tls internal
    reverse_proxy open-webui:8080
}

monitor.kolh.local {
    tls internal
    reverse_proxy grafana:3000
}
```

## litellm/config.yaml

```yaml
model_list:
  - model_name: gpt-4o-mini
    litellm_params:
      model: ollama/llama3.1:8b
      api_base: http://ollama:11434
  - model_name: text-embedding-3-small
    litellm_params:
      model: ollama/nomic-embed-text
      api_base: http://ollama:11434
```

## prometheus/prometheus.yml

```yaml
global:
  scrape_interval: 15s

scrape_configs:
  - job_name: 'gpu'
    static_configs:
      - targets: ['nvidia-exporter:9835']
```

## .env

```
GF_PASS=cambiame123
```

---

## Pasos de despliegue

```bash
cd rag-stack/
docker compose up -d

# Esperar a que ollama este listo, descargar modelos
docker compose exec ollama ollama pull llama3.1:8b
docker compose exec ollama ollama pull nomic-embed-text

# /etc/hosts (en Rocky y en cualquier maquina LAN que quiera acceder)
echo "$(hostname -I | awk '{print $1}') ai.kolh.local monitor.kolh.local" | sudo tee -a /etc/hosts

# Abrir firewall
sudo firewall-cmd --add-service=https --permanent
sudo firewall-cmd --reload

# Verificar
curl -k https://ai.kolh.local/        # debe responder Open WebUI
curl -k https://monitor.kolh.local/   # debe responder Grafana
```

En el navegador:
1. https://ai.kolh.local -> registrar usuario admin -> chat de prueba.
2. Settings -> Documents -> subir un PDF (ej. un manual interno tuyo).
3. Crear nuevo chat -> seleccionar el documento como contexto -> preguntar sobre su contenido.
4. https://monitor.kolh.local -> login admin/cambiame123 -> importar dashboard 14574 (NVIDIA GPU).

---

## Checklist de validacion

- [ ] `docker compose ps` muestra TODOS los servicios `healthy` o `running`.
- [ ] `https://ai.kolh.local` responde con Open WebUI.
- [ ] El modelo Llama 3.1 8B esta cargado y responde a un prompt simple.
- [ ] Subir un PDF y preguntarle al chat sobre su contenido funciona; cita el documento.
- [ ] LiteLLM proxy funciona: `curl -X POST https://ai.kolh.local/api/openai/chat/completions ...`.
- [ ] `https://monitor.kolh.local` muestra Grafana.
- [ ] Dashboard NVIDIA (id 14574) se importa y muestra metricas en vivo.
- [ ] Una maquina diferente de la LAN (con `/etc/hosts` correcto) puede acceder.
- [ ] Stack persiste tras `docker compose down && up` (volumes intactos).
- [ ] Latencia promedio de respuesta < 5s con un modelo 8B y prompts cortos.

---

## Cuando este OK

Marca completado el ejercicio en la leccion 3.7.1.

---

## Troubleshooting

**Ollama no usa GPU**: dentro del contenedor `nvidia-smi`. Si no funciona, falta nvidia-container-toolkit o el runtime no esta configurado (revisa Nivel 3 modulo 3.1).

**Caddy alerta de cert no valido**: es esperado con `tls internal`. Acepta el cert local. Para clientes LAN, importa el root CA de Caddy de `/data/caddy/pki/authorities/local/root.crt`.

**Open WebUI no encuentra modelos**: `docker compose logs open-webui`. Comun: env `OLLAMA_BASE_URL` mal configurado.

**RAG no devuelve nada relevante**: probablemente el embedding no se hizo. En Open WebUI vas a Documents y verifica que el doc tenga 'Indexed'.
