# KOLH Academy - Linux + Docker + IA

> Plataforma web educativa para dominar Linux, Docker y despliegue de IA en
> 4 niveles progresivos. HTML + JS vanilla. Sin frameworks. Compatible con
> GitHub Pages.

**Autor:** Kilder Orlando Leyva Herrera (KOLH) - Analista TI, SEDAPAL ETIC.

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](#licencia)

---

## Vista previa

> Capturas en `docs/screenshots/` (anadir despues del primer despliegue).

- Portal principal: `docs/screenshots/portal.png`
- Nivel 1 - terminal interactiva: `docs/screenshots/nivel1-terminal.png`
- Nivel 3 - ejercicios GPU: `docs/screenshots/nivel3.png`

---

## Que es

Cuatro niveles, ~120 lecciones, ~85 ejercicios, 4 proyectos finales reales:

| Nivel | Tema | Duracion | Lecciones | Ejercicios | Proyecto Final |
|------:|------|---------:|----------:|----------:|----------------|
| 1 | Linux Basico | 4 sem | 34 | 54 | Disk monitor con systemd timer |
| 2 | Docker Intermedio | 4 sem | 26 | 16 | Stack Postgres + API + Nginx |
| 3 | GPU + IA Local | 4 sem | 17 | 11 | RAG completo (Ollama + Qdrant + Open WebUI) |
| 4 | Experto / Plataforma | 4 sem | 20 |  5 | Plataforma multi-modelo lista para SEDAPAL |
| **Total** | | **16 sem** | **97** | **86** | **4 proyectos reales** |

Caracteristicas:
- **Terminal Rocky Linux 9 simulada** en el navegador (xterm.js + filesystem virtual).
- **24 comandos Linux** implementados con flags realistas.
- **Validacion automatica** de ejercicios contra estado del FS, comandos ejecutados o quizzes.
- **Tracking de progreso** persistente en localStorage.
- **Export/Import** de progreso como JSON.
- **Desbloqueo progresivo**: Nivel N+1 al 80% del Nivel N.
- **Proyectos finales** que se ejecutan en tu Rocky 9 real.

---

## Como usar

### Localmente

```bash
# Opcion A: Python (recomendado, viene con Rocky)
cd linux-ai-academy/
python3 -m http.server 8000
# Abre http://localhost:8000

# Opcion B: Node
npx serve .
# Abre http://localhost:3000
```

`localStorage` solo persiste con servidor (no con `file://`).

### Online (GitHub Pages)

Una vez deployado:

```
https://TU_USUARIO.github.io/linux-ai-academy/
```

Reemplaza `TU_USUARIO` por tu usuario de GitHub. Ver `docs/DEPLOY-GITHUB-PAGES.md`
para la guia completa.

---

## Pre-requisitos

### Para los niveles 1 y 2 (todo en navegador o VM Rocky basica)

- Navegador moderno (Chrome, Firefox, Edge).
- Para los proyectos finales: Rocky Linux 9 en VirtualBox o equivalente.

### Para el Nivel 3 (GPU + IA)

- Rocky Linux 9 en bare-metal o KVM con vfio (NO VirtualBox; ver `docs/setup-gpu-nvidia.md`).
- GPU NVIDIA con al menos 8 GB VRAM (para modelos 7B-8B en FP16, o 4 GB con cuantizacion 4-bit).
- Driver NVIDIA + CUDA toolkit + nvidia-container-toolkit.

### Para el Nivel 4

- Todo lo del Nivel 3.
- Acceso a un destino S3-compatible (MinIO, R2, AWS) para backups offsite.
- Repo GitHub para CI/CD.

---

## Estructura

```
linux-ai-academy/
├── index.html              Portal principal (selector de nivel)
├── shared/                 Codigo compartido
│   ├── styles.css          Tokens visuales KOLH
│   ├── filesystem.js       FS virtual de Rocky 9
│   ├── terminal.js         Wrapper xterm.js + parser
│   ├── commands/           24 comandos Linux + 60+ stubs
│   ├── progress.js         Tracking + export/import
│   ├── validator.js        Motor de validacion
│   ├── content-loader.js   Carga lecciones.json
│   ├── level-page.js       SPA reutilizable (niveles 2/3/4)
│   └── level-page.css      Estilos compartidos
├── nivel-1-basico/         Linux fundamentals
├── nivel-2-intermedio/     Docker profesional
├── nivel-3-avanzado/       GPU + LLMs locales + RAG
├── nivel-4-experto/        Hardening + k3s + observabilidad
├── proyectos-finales/      4 proyectos reales para Rocky
├── docs/                   Guias (GPU, deploy)
└── PROMPT_MAESTRO.md       Especificacion canonica
```

---

## Comandos Linux implementados en la terminal simulada

**Filesystem y archivos:** `pwd`, `ls`, `cd`, `mkdir`, `rmdir`, `rm`, `cp`, `mv`, `touch`, `cat`

**Lectura y busqueda:** `head`, `tail`, `wc`, `grep`, `find`, `which`

**Permisos y propiedad:** `chmod` (numerico y simbolico), `chown`

**Identidad:** `whoami`, `id`, `groups`

**Salida y shell:** `echo`, `clear`, `history`

Los comandos avanzados (`systemctl`, `docker`, `nvidia-smi`, `kubectl`,
`useradd`, etc.) son stubs que muestran un mensaje claro indicando que
la practica es en tu Rocky real.

---

## Reglas del progreso

- Cada nivel se desbloquea cuando el anterior llega al **80% completo**.
- Dentro de un nivel, los modulos pueden hacerse en cualquier orden.
- Dentro de un modulo, las lecciones son secuenciales.
- El progreso se guarda en `localStorage` del navegador.
- Puedes exportarlo a JSON y importarlo en otro navegador/maquina.

---

## Stack tecnico

- **HTML + JS vanilla** (modulos ES6). Sin React, Vue, Tailwind.
- **xterm.js 5.3** desde CDN (no instalado localmente).
- **Filesystem virtual propio** (no BrowserFS).
- **localStorage** para persistencia.
- **Sin build step**. Sirve los archivos como estan.

---

## Licencia

MIT. Ver [LICENSE](LICENSE) si existe; si no, asumir MIT.

```
Copyright (c) 2026 Kilder Orlando Leyva Herrera (KOLH)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.
```

---

## Creditos

- Construido con [Claude Code](https://claude.com/claude-code) en colaboracion con KOLH.
- Inspirado en RHCSA, Linux Bible, Docker docs oficiales.
- xterm.js: https://xtermjs.org/
