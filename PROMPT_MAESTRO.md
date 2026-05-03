# PROMPT MAESTRO — Linux + Docker + IA Academy (KOLH)

> **Para Claude Code:** Lee este archivo completo antes de generar nada. Contiene la especificación total del proyecto. Sigue el orden de fases tal como está. No improvises estructura. Si algo no está claro aquí, pregunta antes de generar.

---

## 0. CONTEXTO DEL USUARIO

- **Usuario:** Kilder Orlando Leyva Herrera (KOLH), Analista TI en SEDAPAL.
- **Nivel actual Linux:** cero. Nivel actual Docker: medio.
- **Hardware:** Laptop con Rocky Linux 9 en VirtualBox + GPU NVIDIA dedicada en host Windows.
- **Objetivo:** Dominar Linux + Docker orientado a despliegue de IA, en 4 niveles de ~1 mes cada uno.
- **Stack del proyecto:** HTML + JS puro single-file por nivel. Sin frameworks pesados. Compatible con GitHub Pages.

---

## 1. ESTRUCTURA DE CARPETAS A CREAR

```
linux-ai-academy/
├── README.md
├── index.html                    # Portal principal (selector de nivel)
├── shared/
│   ├── styles.css                # Tokens KOLH globales
│   ├── terminal.js               # Emulador xterm.js + filesystem virtual
│   ├── filesystem.js             # FS virtual de Rocky Linux 9
│   ├── commands/                 # Implementación de comandos Linux
│   │   ├── ls.js
│   │   ├── cd.js
│   │   ├── chmod.js
│   │   ├── systemctl.js
│   │   ├── docker.js
│   │   └── ...
│   ├── progress.js               # Sistema de tracking con localStorage
│   ├── validator.js              # Motor de validación de ejercicios
│   └── content-loader.js         # Carga lecciones desde JSON
├── nivel-1-basico/
│   ├── nivel1.html               # SPA del nivel 1
│   ├── lecciones.json            # Contenido estructurado del nivel
│   └── escenarios/               # Estados de FS pre-cargados para ejercicios
│       ├── ejercicio-01.json
│       └── ...
├── nivel-2-intermedio/
│   ├── nivel2.html
│   ├── lecciones.json
│   └── escenarios/
├── nivel-3-avanzado/
│   ├── nivel3.html
│   ├── lecciones.json
│   └── escenarios/
├── nivel-4-experto/
│   ├── nivel4.html
│   ├── lecciones.json
│   └── escenarios/
├── proyectos-finales/
│   ├── nivel1-systemd-service/   # Mini-proyectos REALES en Rocky
│   ├── nivel2-stack-compose/
│   ├── nivel3-rag-completo/
│   └── nivel4-plataforma-ia/
└── docs/
    ├── instalacion-rocky.md
    ├── setup-gpu-nvidia.md
    └── glosario.md
```

---

## 2. DISEÑO VISUAL — ESTILO KOLH

Toma como referencia el estilo dark-tech ya usado en proyectos previos del usuario (Plan Docker, dashboards SEDAPAL, peru-elige-2026).

### Paleta (CSS variables obligatorias en `shared/styles.css`)

```css
:root {
  --bg: #0d1117;
  --panel: #161b22;
  --panel-2: #1c2128;
  --border: #30363d;
  --text: #c9d1d9;
  --text-dim: #8b949e;
  --accent: #2496ed;       /* Docker blue, branding principal */
  --accent-2: #58a6ff;
  --green: #3fb950;
  --yellow: #d29922;
  --red: #f85149;
  --purple: #bc8cff;       /* Para IA / NVIDIA temas */
  --code-bg: #0d1117;
  --terminal-bg: #000000;
  --terminal-text: #00ff41; /* Verde Matrix para terminal */
}
```

### Tipografía

- **Body:** -apple-system, BlinkMacSystemFont, "Segoe UI", "Inter", system-ui, sans-serif
- **Code/Terminal:** "SF Mono", "JetBrains Mono", "Consolas", "Monaco", monospace

### Componentes reutilizables (definidos en `shared/styles.css`)

- `.kolh-card` — paneles con borde y fondo `--panel`
- `.kolh-badge` — etiquetas de estado
- `.kolh-btn-primary` / `.kolh-btn-secondary`
- `.kolh-progress` — barra de progreso con gradiente accent → green
- `.kolh-code-block` — bloques de código con sintaxis
- `.kolh-mnemonic` — cajas con borde dashed accent
- `.kolh-practice` — cajas con borde green
- `.kolh-warning` — cajas con borde yellow
- `.kolh-error` — cajas con borde red

### Branding

En cada HTML, header con:
- Badge "KOLH ACADEMY"
- Título del nivel
- Subtítulo descriptivo
- Stats grid: tiempo total, lecciones, tu progreso %

Footer simple con: "Construido con Claude Code · KOLH 2026 · SEDAPAL ETIC"

---

## 3. SIMULADOR DE TERMINAL — ESPECIFICACIÓN DETALLADA

Esta es la pieza más compleja. Dedícale especial cuidado.

### 3.1 Tecnología base

- **xterm.js** (versión 5.x) cargada desde CDN: `https://cdn.jsdelivr.net/npm/xterm@5.3.0/lib/xterm.min.js`
- CSS: `https://cdn.jsdelivr.net/npm/xterm@5.3.0/css/xterm.min.css`
- **NO usar BrowserFS** (es pesado y obsoleto). Implementar FS virtual propio en `filesystem.js`.

### 3.2 Filesystem virtual (`shared/filesystem.js`)

Estructura de objeto JS que represente un Rocky Linux 9 mínimo pero realista:

```javascript
const initialFS = {
  '/': {
    type: 'dir',
    perms: 'drwxr-xr-x',
    owner: 'root',
    group: 'root',
    children: {
      'etc': { /* ... */ },
      'home': { /* ... */ },
      'var': { /* ... */ },
      'usr': { /* ... */ },
      'root': { /* ... */ },
      'tmp': { /* ... */ },
      'opt': { /* ... */ },
      'proc': { /* ... */ },
      'sys': { /* ... */ }
    }
  }
};
```

Cada nodo tiene: `type` (dir/file/symlink), `perms`, `owner`, `group`, `size`, `mtime`, `content` (para archivos), `children` (para dirs), `target` (para symlinks).

Pre-poblar con archivos realistas:
- `/etc/passwd`, `/etc/group`, `/etc/shadow` (con usuarios reales: root, kolh, nginx, postgres, etc)
- `/etc/os-release` (Rocky Linux 9.3)
- `/etc/hostname`
- `/etc/resolv.conf`
- `/var/log/messages`, `/var/log/secure` (con líneas realistas)
- `/home/kolh/` con archivos de ejemplo

Funciones API:
- `fs.read(path)` → contenido o error
- `fs.write(path, content, opts)` → crea/sobrescribe
- `fs.list(path)` → array de hijos
- `fs.mkdir(path)`, `fs.rmdir(path)`, `fs.rm(path)`, `fs.cp(src, dst)`, `fs.mv(src, dst)`
- `fs.chmod(path, mode)`, `fs.chown(path, owner, group)`
- `fs.exists(path)`, `fs.stat(path)`
- `fs.snapshot()` → serializa estado para guardar
- `fs.restore(snapshot)` → restaura estado para escenarios

### 3.3 Estado del shell (`shared/terminal.js`)

```javascript
const shellState = {
  cwd: '/home/kolh',
  user: 'kolh',
  env: {
    HOME: '/home/kolh',
    USER: 'kolh',
    PATH: '/usr/local/bin:/usr/bin:/bin',
    SHELL: '/bin/bash',
    LANG: 'en_US.UTF-8'
  },
  history: [],
  exitCode: 0,
  isRoot: false,        // toggleable con sudo / su
  promptColor: 'green'
};
```

Prompt visual: `[kolh@rocky-vm ~]$ ` (verde) o `[root@rocky-vm ~]# ` (rojo).

### 3.4 Comandos a implementar (`shared/commands/`)

**Mínimo viable (Nivel 1):**
- `ls`, `cd`, `pwd`, `mkdir`, `rmdir`, `rm`, `cp`, `mv`, `touch`, `cat`, `echo`, `clear`, `history`, `exit`
- `chmod`, `chown`, `chgrp`, `umask`
- `whoami`, `id`, `groups`, `su`, `sudo`, `passwd` (simulado)
- `useradd`, `userdel`, `usermod`, `groupadd`
- `ps`, `top` (snapshot estático), `kill`, `pkill`, `jobs`, `bg`, `fg`
- `systemctl` (start/stop/status/enable/disable/restart) — simula servicios pre-definidos
- `journalctl` (con flags básicos)
- `ip`, `ss`, `firewall-cmd`, `ping`
- `nano` (simulado: abre editor modal HTML), `vi`/`vim` (modo simplificado: insert/normal/save/quit)
- `grep`, `find`, `which`, `whereis`, `locate`
- `head`, `tail`, `less`, `more`, `wc`, `sort`, `uniq`, `cut`, `tr`, `awk` básico, `sed` básico
- `man` (devuelve textos pre-cargados de man pages comunes)
- Pipes `|`, redirección `>`, `>>`, `<`
- `&&`, `||`, `;`
- Variables: `$VAR`, `export`, `env`

**Adicional (Nivel 2):**
- `docker` completo (run, ps, build, images, logs, exec, stop, rm, network, volume, compose)
- Estado interno de "contenedores corriendo" persistido en localStorage

**Adicional (Nivel 3):**
- `nvidia-smi` (output simulado realista)
- `nvidia-docker`, `docker run --gpus`
- `curl`, `wget`
- `git` básico (clone, pull, push, status, log)
- `ollama`, `vllm` (comandos básicos)

**Adicional (Nivel 4):**
- `kubectl`, `k3s`, `helm`
- `iptables`, `nftables`, `setsebool`, `getenforce`, `setenforce`
- `auditctl`, `aureport`
- `rsync`, `restic`, `lvm` commands

### 3.5 Cada comando se implementa así

```javascript
// shared/commands/ls.js
export function ls(args, flags, shell, fs, term) {
  // args: ['/etc'] o []
  // flags: {l: true, a: true, h: false}
  // shell: estado del shell (cwd, user, env)
  // fs: API filesystem
  // term: API terminal (write, writeln, error)
  
  const path = args[0] || shell.cwd;
  
  if (!fs.exists(path)) {
    term.error(`ls: cannot access '${path}': No such file or directory`);
    return 2;
  }
  
  // ... lógica
  return 0; // exit code
}
```

### 3.6 Modo "challenge"

El terminal tiene un modo especial donde:
- Se carga un escenario pre-poblado (archivo JSON con snapshot de FS).
- Se muestra al usuario una tarea: "Cambia los permisos de /etc/myapp.conf a 640 y haz que pertenezca al usuario nginx"
- El usuario ejecuta comandos.
- Al pulsar "Verificar", el motor compara el estado actual del FS con el estado esperado.
- Si coincide → "✓ Ejercicio correcto" + avanza.
- Si no → muestra qué condiciones fallaron + tip.

---

## 4. SISTEMA DE PROGRESO (`shared/progress.js`)

```javascript
// Estructura en localStorage
{
  "user": "KOLH",
  "lastAccess": "2026-05-03T...",
  "levels": {
    "1": {
      "started": true,
      "completed": false,
      "modules": {
        "1.1": { "completed": true, "score": 100, "time": 1800 },
        "1.2": { "completed": true, "score": 90, "time": 2400 },
        "1.3": { "completed": false, "currentLesson": 3 }
      }
    }
  },
  "totalTime": 14400,
  "achievements": ["first-command", "sudo-master", "permission-pro"]
}
```

### Reglas de unlock

- Nivel N+1 desbloqueado solo cuando Nivel N está al 80% completo.
- Dentro de un nivel, módulos pueden hacerse en cualquier orden (libertad).
- Dentro de un módulo, lecciones son secuenciales.

### Achievements (gamificación opcional pero recomendada)

Lista mínima:
- `first-command` — Ejecuta tu primer comando.
- `permission-pro` — Resuelve 5 ejercicios de chmod sin error.
- `sudo-master` — Usa sudo correctamente 10 veces.
- `service-keeper` — Configura tu primer servicio systemd.
- `docker-deployer` — Despliega tu primer stack con compose.
- `gpu-summoner` — Ejecuta tu primer modelo en GPU.
- `rag-architect` — Despliega un RAG completo.
- `production-ready` — Completa el proyecto final del Nivel 4.

---

## 5. CONTENIDO POR NIVEL

### NIVEL 1 — BÁSICO (4 semanas)

**Módulo 1.1 — Primeros pasos** (Semana 1, días 1-3)
- Lección 1: ¿Qué es Linux? Anatomía de Rocky.
- Lección 2: Tu primer login. El prompt explicado.
- Lección 3: Comandos esenciales (pwd, ls, cd, clear).
- Lección 4: Estructura del filesystem (FHS).
- Ejercicios: 5 challenges progresivos.

**Módulo 1.2 — Archivos y directorios** (Semana 1, días 4-7)
- Lección 5: Crear, mover, copiar, borrar.
- Lección 6: Ver contenido (cat, less, head, tail).
- Lección 7: Buscar (find, grep, which).
- Lección 8: Pipes y redirección.
- Ejercicios: 8 challenges.

**Módulo 1.3 — Permisos y propietarios** (Semana 2)
- Lección 9: El modelo Unix de permisos.
- Lección 10: chmod numérico (chmod 750).
- Lección 11: chmod simbólico (chmod u+x).
- Lección 12: chown y chgrp.
- Lección 13: Permisos especiales (SUID, SGID, sticky).
- Lección 14: umask.
- Ejercicios: 12 challenges (este es el tema más evaluado en RHCSA).

**Módulo 1.4 — Usuarios y grupos** (Semana 3, días 1-4)
- Lección 15: /etc/passwd, /etc/shadow, /etc/group.
- Lección 16: useradd, usermod, userdel.
- Lección 17: groupadd, gpasswd.
- Lección 18: sudo y /etc/sudoers.
- Ejercicios: 8 challenges.

**Módulo 1.5 — Procesos** (Semana 3, días 5-7)
- Lección 19: ¿Qué es un proceso? PID, PPID.
- Lección 20: ps, top, htop.
- Lección 21: kill, signals (SIGTERM, SIGKILL).
- Lección 22: Procesos en background (&, jobs, fg, bg).
- Ejercicios: 6 challenges.

**Módulo 1.6 — Servicios systemd** (Semana 4, días 1-4)
- Lección 23: ¿Qué es systemd?
- Lección 24: systemctl (start, stop, status, enable).
- Lección 25: journalctl básico.
- Lección 26: Crear tu primer servicio (.service file).
- Ejercicios: 5 challenges.

**Módulo 1.7 — Networking básico** (Semana 4, días 5-6)
- Lección 27: ip addr, ip route.
- Lección 28: ss y netstat.
- Lección 29: firewall-cmd básico.
- Ejercicios: 4 challenges.

**Módulo 1.8 — Editores** (Semana 4, día 7)
- Lección 30: nano (lo amigable).
- Lección 31: vim survival kit (i, ESC, :wq, dd, /search).
- Ejercicios: 3 challenges.

**PROYECTO FINAL NIVEL 1** (real, en su Rocky):
"Crea un usuario `monitor`, dale permisos sudo limitados, escribe un script que registre cada hora el uso de disco en `/var/log/disk-monitor.log`, configúralo como servicio systemd con timer, y verifica logs con journalctl."

### NIVEL 2 — INTERMEDIO (4 semanas)

**Módulo 2.1 — Docker en Rocky de verdad** (Semana 1)
- Instalación oficial de docker-ce en Rocky 9.
- Daemon, sockets, rootless mode.
- Diferencias con Docker Desktop en Windows.
- Permisos: añadir usuario al grupo docker.

**Módulo 2.2 — Dockerfile profesional** (Semana 2)
- Multi-stage builds.
- Optimización de capas.
- .dockerignore.
- BuildKit y caché.
- Imágenes distroless / Alpine vs UBI.
- Linting con hadolint.

**Módulo 2.3 — docker-compose** (Semana 2-3)
- Estructura del compose.yaml.
- Servicios, redes, volúmenes.
- Variables de entorno y .env.
- Profiles, depends_on, healthchecks.
- Override files (compose.override.yaml).

**Módulo 2.4 — Volúmenes y datos persistentes** (Semana 3)
- Bind mounts vs named volumes.
- Backups de volúmenes.
- Permisos en volúmenes (clásico problema de PUID/PGID).

**Módulo 2.5 — Redes Docker** (Semana 3)
- Bridge, host, none, overlay.
- DNS interno.
- Exposición de puertos vs publicación.
- Comunicación entre contenedores.

**Módulo 2.6 — Logs, healthchecks y restart** (Semana 4)
- Drivers de logs (json-file, journald).
- Healthchecks en Dockerfile y compose.
- Restart policies.
- Recursos (CPU, memoria limits).

**Módulo 2.7 — Registry privado** (Semana 4)
- Levantar un registry local en Rocky.
- Push/pull con TLS.
- Autenticación básica.

**PROYECTO FINAL NIVEL 2** (real):
"Despliega con docker-compose un stack completo: Postgres + API REST (Node o Spring) + Nginx reverse proxy. Persiste datos en volumen, healthcheck en cada servicio, restart unless-stopped, expone solo nginx al host, los demás solo en red interna. Documenta cada decisión."

### NIVEL 3 — AVANZADO (4 semanas)

**Módulo 3.1 — GPU passthrough en Rocky** (Semana 1)
- Driver NVIDIA en Rocky 9 (instalación correcta vía repos oficiales).
- CUDA toolkit.
- nvidia-container-toolkit.
- Verificación: `docker run --gpus all nvidia/cuda nvidia-smi`.
- Troubleshooting clásico (firmware, kernel modules).

**Módulo 3.2 — Servir LLMs locales** (Semana 1-2)
- Ollama en Docker con GPU.
- vLLM (servidor de alto rendimiento).
- Text Generation Inference (TGI) de HuggingFace.
- Comparativa de performance.
- Modelos cuantizados (GGUF, AWQ, GPTQ).

**Módulo 3.3 — Bases vectoriales** (Semana 2)
- pgvector como extensión Postgres.
- Qdrant (su favorita por simplicidad).
- Milvus (enterprise).
- Comparativa para casos SEDAPAL.

**Módulo 3.4 — RAG completo** (Semana 3)
- Arquitectura RAG: ingesta → chunking → embedding → vector store → retrieval → augmented generation.
- LiteLLM como gateway.
- Open WebUI como frontend.
- Conexión Ollama + Qdrant + Open WebUI.

**Módulo 3.5 — Reverse proxy + HTTPS** (Semana 3)
- Nginx como reverse proxy de los servicios IA.
- Certbot + Let's Encrypt (o autofirmados para LAN).
- Caddy como alternativa (HTTPS automático).

**Módulo 3.6 — Monitoring de inferencia** (Semana 4)
- Prometheus en Docker.
- Grafana con dashboards pre-hechos.
- Métricas de Ollama/vLLM (latency, tokens/s, GPU usage).
- Alertas básicas.

**PROYECTO FINAL NIVEL 3** (real):
"Despliega un chatbot RAG completo en tu Rocky: Ollama con un modelo de tu elección + Qdrant con tus PDFs (los reales de SEDAPAL si quieres) + LiteLLM gateway + Open WebUI + Nginx con HTTPS + Prometheus/Grafana monitoreando todo. Compose único. Accesible desde otra máquina de tu LAN."

### NIVEL 4 — EXPERTO (4 semanas)

**Módulo 4.1 — Hardening Rocky** (Semana 1)
- SELinux desde cero (enforcing, permissive, contextos).
- audit2allow para custom policies.
- fail2ban.
- auditd y aureport.
- Hardening SSH (keys-only, port change, fail2ban integration).

**Módulo 4.2 — Backups serios** (Semana 2)
- rsync con --link-dest (snapshots incrementales).
- restic con repositorio cifrado.
- LVM snapshots para BBDD.
- Estrategia 3-2-1.
- Restore drills.

**Módulo 4.3 — Kubernetes ligero (k3s)** (Semana 2-3)
- Instalación de k3s en Rocky.
- kubectl básico.
- Pods, Services, Deployments, ConfigMaps, Secrets.
- Helm para instalar charts.
- Ingress con Traefik (incluido en k3s).

**Módulo 4.4 — CI/CD para modelos** (Semana 3)
- GitHub Actions → SSH → Rocky.
- Webhook receiver con un mini servidor.
- Estrategia blue-green con docker-compose.
- Versionado de modelos (DVC o tags simples).

**Módulo 4.5 — Observabilidad completa** (Semana 4)
- Loki para logs centralizados.
- Promtail como agente.
- Tempo o Jaeger para traces.
- Alertmanager + canal a Slack/email.
- SLOs y error budgets.

**Módulo 4.6 — Tuning de performance** (Semana 4)
- sysctl tuning para inferencia (vm.swappiness, net.core.*).
- NUMA y CPU pinning para LLMs grandes.
- Hugepages.
- ulimits y systemd resource control.

**PROYECTO FINAL NIVEL 4** (real, ambicioso):
"Construye una plataforma multi-modelo de IA con: 3+ modelos (Ollama + vLLM), API gateway con autenticación JWT, rate limiting, métricas exportadas a Prometheus, logs centralizados en Loki, alertas configuradas, backups automáticos diarios, SELinux enforcing, deploy automatizado vía git push, documentación completa estilo runbook. Esto es algo que SÍ podrías presentar como proyecto real a Víctor Guevara en SEDAPAL."

---

## 6. FORMATO DE `lecciones.json`

Cada nivel tiene su archivo `lecciones.json` con esta estructura:

```json
{
  "nivel": 1,
  "titulo": "Sobreviviendo en Rocky",
  "duracionEstimada": 30,
  "modulos": [
    {
      "id": "1.1",
      "titulo": "Primeros pasos",
      "duracionDias": 3,
      "lecciones": [
        {
          "id": "1.1.1",
          "titulo": "¿Qué es Linux? Anatomía de Rocky",
          "tipo": "teoria",
          "duracionMin": 10,
          "contenido": {
            "introduccion": "Texto markdown con la teoría...",
            "puntos": ["Linux es...", "Rocky es..."],
            "imagenes": [],
            "video": null
          }
        },
        {
          "id": "1.1.3",
          "titulo": "Comandos esenciales",
          "tipo": "practica",
          "duracionMin": 20,
          "contenido": {
            "explicacion": "...",
            "comandos": [
              {"cmd": "pwd", "desc": "Print working directory"},
              {"cmd": "ls", "desc": "List directory"}
            ]
          },
          "ejercicios": [
            {
              "id": "ej1",
              "tarea": "Navega al directorio /etc y lista todos los archivos incluyendo ocultos",
              "escenarioInicial": "default",
              "validacion": {
                "tipo": "estado-fs",
                "esperado": {
                  "shellState.cwd": "/etc"
                }
              },
              "tip": "Usa cd para navegar y ls -la para listar incluyendo ocultos",
              "solucion": "cd /etc\\nls -la"
            }
          ]
        }
      ]
    }
  ]
}
```

### Tipos de lección

- `teoria` — solo lectura, conceptos.
- `practica` — terminal interactiva con ejercicios.
- `quiz` — preguntas multiple choice o verdadero/falso.
- `proyecto` — proyecto guiado paso a paso.

### Tipos de validación

- `estado-fs` — compara estado del filesystem virtual.
- `comando-ejecutado` — verifica que se haya ejecutado X comando.
- `output-contiene` — verifica que el output contenga cierto texto.
- `quiz` — verifica respuestas a preguntas.
- `manual` — el usuario marca como completado (para proyectos en su Rocky real).

---

## 7. INTERFAZ DEL HTML POR NIVEL

Cada `nivel-X/nivelX.html` debe tener:

### Layout

```
┌─────────────────────────────────────────────────────┐
│ HEADER: KOLH ACADEMY · NIVEL X · Stats              │
├──────────────┬──────────────────────────────────────┤
│              │                                       │
│  SIDEBAR     │  CONTENT AREA                         │
│  (módulos    │  ┌─────────────────────────────────┐  │
│   con check  │  │ Lección activa                  │  │
│   de         │  │  - teoría/práctica/quiz         │  │
│   progreso)  │  │  - terminal embebida si aplica  │  │
│              │  │  - botón "Verificar/Siguiente"  │  │
│              │  └─────────────────────────────────┘  │
│              │                                       │
├──────────────┴──────────────────────────────────────┤
│ FOOTER: Progreso global / Reset / Volver al portal  │
└─────────────────────────────────────────────────────┘
```

### Comportamiento

- Sidebar con árbol de módulos/lecciones, con estado visual (completada ✓, actual ●, bloqueada 🔒).
- Click en lección la abre en content area.
- Si tipo es `practica`, aparece terminal abajo del enunciado.
- Botón "Verificar" valida según el tipo de validación.
- Botón "Siguiente" desbloquea cuando se completa.
- Atajo de teclado: `Ctrl+Enter` para verificar, flechas para navegar lecciones.

---

## 8. PORTAL PRINCIPAL (`index.html`)

Página de bienvenida con:

- Header KOLH Academy.
- Hero: "Domina Linux + Docker + IA en 4 niveles".
- Grid de 4 cards (uno por nivel) con:
  - Título y subtítulo.
  - Duración estimada.
  - % completado.
  - Badge de estado: "No iniciado" / "En progreso" / "Completado".
  - Botón "Comenzar" / "Continuar" / "Repasar".
  - Bloqueado si el anterior no está al 80%.
- Stats globales: tiempo total invertido, achievements ganados, racha de días.
- Quick links: Cheatsheet, Glosario, Setup Rocky+GPU.

---

## 9. ORDEN DE GENERACIÓN PARA CLAUDE CODE

**Sigue este orden estrictamente. No saltarse fases.**

### FASE 1 — Bootstrap (genera primero esto)

1. Crear estructura de carpetas vacía.
2. `README.md` con descripción del proyecto, instrucciones de uso, tabla de contenido.
3. `shared/styles.css` — todas las variables CSS y clases base de KOLH.
4. `shared/filesystem.js` — implementación completa del FS virtual con seed data realista.
5. `shared/terminal.js` — wrapper de xterm.js + parser de comandos + dispatch.
6. `shared/progress.js` — sistema de tracking con localStorage.
7. `shared/validator.js` — motor de validación.
8. `shared/content-loader.js` — fetch + parse de lecciones.json.
9. `shared/commands/` — TODOS los comandos del Nivel 1 (al menos 30 comandos).
10. `index.html` — portal principal.

**Punto de control:** al terminar la Fase 1, el usuario debe poder abrir `index.html`, ver el portal con 4 cards, y aunque ningún nivel tenga contenido, la terminal embebida debe funcionar para `pwd`, `ls`, `cd`, `mkdir`, `chmod`, etc.

### FASE 2 — Nivel 1 completo

1. `nivel-1-basico/lecciones.json` — TODO el contenido del Nivel 1 (8 módulos, ~30 lecciones).
2. `nivel-1-basico/nivel1.html` — SPA con sidebar, content area, terminal.
3. `nivel-1-basico/escenarios/*.json` — al menos 50 escenarios (uno por ejercicio).
4. `proyectos-finales/nivel1-systemd-service/` — guía paso a paso del proyecto real.

**Punto de control:** el usuario puede completar el Nivel 1 entero sin salir del navegador. La terminal valida cada ejercicio. Al final, el proyecto real lo ejecuta en su Rocky 9.

### FASE 3, 4, 5 — Niveles 2, 3, 4

Misma estructura que Fase 2. Cada uno se genera DESPUÉS de que el usuario haya validado el anterior. NO generar los 4 niveles a la vez (es demasiado contenido para una sola pasada).

---

## 10. INSTRUCCIONES ESPECÍFICAS PARA CLAUDE CODE

### Sobre cómo trabajar

- **Genera código real, no placeholders.** Si una función debe tener 100 líneas, escribe las 100 líneas.
- **No uses frameworks.** HTML + JS vanilla + CSS vanilla. Sin React, sin Vue, sin Tailwind.
- **Usa imports tipo módulo ES6** con `<script type="module">`.
- **Comenta el código en español** para que KOLH pueda entenderlo y modificarlo.
- **NO uses emojis dentro del código fuente** (bug histórico con encoding). Sí en strings de UI.

### Sobre xterm.js

- Carga desde CDN, no instalar localmente.
- Configuración recomendada:
  ```javascript
  const term = new Terminal({
    cursorBlink: true,
    fontSize: 14,
    fontFamily: 'Consolas, "Courier New", monospace',
    theme: {
      background: '#000000',
      foreground: '#00ff41',
      cursor: '#00ff41'
    },
    rows: 24,
    cols: 80
  });
  ```

### Sobre validación

- Cada ejercicio DEBE tener un escenario inicial reproducible.
- El motor de validación NO debe modificar el estado entre runs (idempotente).
- Mostrar mensajes de error específicos: no solo "incorrecto", sino "esperaba que /etc/myapp.conf tuviera permisos 640 pero tiene 644".

### Sobre rendimiento

- Cada `nivelX.html` debe pesar < 200 KB minificado.
- `lecciones.json` puede ser grande pero cargar lazy: solo el módulo activo en memoria.
- Filesystem virtual no debe pasar de 1 MB en localStorage (snapshot comprimido si es necesario).

### Sobre extensibilidad

- KOLH debe poder agregar nuevas lecciones editando solo `lecciones.json`.
- Agregar nuevos comandos = crear archivo en `shared/commands/` + registrarlo en un dispatcher.
- Agregar achievements = editar un solo archivo `shared/achievements.js`.

---

## 11. CHECKLIST DE CALIDAD ANTES DE ENTREGAR

Antes de decir "terminado", verifica:

- [ ] El portal abre y se ve bien en desktop y móvil.
- [ ] Los 4 niveles aparecen como cards.
- [ ] El Nivel 1 abre y muestra todos los módulos en sidebar.
- [ ] Al menos 5 lecciones del Nivel 1 son completables end-to-end.
- [ ] La terminal acepta y ejecuta los comandos básicos sin error.
- [ ] localStorage guarda y restaura progreso correctamente.
- [ ] Los estilos KOLH son consistentes en todas las páginas.
- [ ] No hay errores en la consola del navegador.
- [ ] El README tiene instrucciones claras para servir el proyecto (`python -m http.server` o `npx serve`).
- [ ] Hay un `.gitignore` con `node_modules`, `.DS_Store`, etc.
- [ ] El proyecto se puede subir a GitHub Pages sin modificaciones.

---

## 12. NOTAS FINALES PARA CLAUDE CODE

- Si encuentras una decisión técnica ambigua, **pregunta al usuario** antes de decidir.
- Si una funcionalidad es muy compleja para implementar en una sola pasada, **divídela en sub-tareas** y avisa.
- Prioriza **completitud sobre features extra**: mejor un Nivel 1 sólido y funcional que 4 niveles a medias.
- KOLH valora **diagnósticos directos**: si algo falla, di qué falla y cómo arreglarlo, no des vueltas.
- Cuando termines la Fase 1, **NO continúes automáticamente** con la Fase 2. Detente y pide al usuario que valide.

---

**FIN DEL PROMPT MAESTRO.**

Cuando estés listo, comienza con la FASE 1 — Bootstrap. Crea la estructura, los archivos compartidos, el portal y el simulador de terminal funcional. No generes contenido de lecciones todavía; eso viene en la Fase 2.
