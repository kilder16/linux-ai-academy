# Desplegar KOLH Academy en GitHub Pages

> Guia paso a paso para subir el proyecto a GitHub y habilitarlo como sitio
> publico via GitHub Pages. Tiempo: ~10 minutos.

---

## Pre-requisitos

- Cuenta en github.com.
- Git instalado en tu maquina (`git --version` debe responder).
- Configuracion de identidad git (una vez):
  ```bash
  git config --global user.name "Tu Nombre"
  git config --global user.email "tu@email.com"
  ```

---

## 1. Crear el repositorio en GitHub

1. Ir a https://github.com/new
2. Repository name: `linux-ai-academy`
3. Description (opcional): "KOLH Academy - Linux + Docker + IA en 4 niveles"
4. Visibility: **Public** (necesario para que GitHub Pages sea gratuito).
5. **NO** marques "Add a README file", "Add .gitignore", ni licencia (ya estan en local).
6. Click "Create repository".

GitHub te mostrara una pagina con instrucciones tipo "push an existing repository".

---

## 2. Inicializar git en local y subir

Reemplaza `TU_USUARIO` por tu username de GitHub.

```bash
cd D:/proyectos/linux-ai-academy

# Inicializar repo (si no esta inicializado)
git init -b main

# Agregar todo y crear primer commit
git add .
git commit -m "Initial KOLH Academy: 4 niveles completos, terminal simulada, RAG"

# Conectar con el repo remoto
git remote add origin https://github.com/TU_USUARIO/linux-ai-academy.git

# Subir
git push -u origin main
```

GitHub te pedira autenticacion. La forma moderna es con un Personal Access Token:

1. Ir a https://github.com/settings/tokens/new
2. Note: "git push linux-ai-academy"
3. Expiration: 90 days (o lo que quieras)
4. Permisos: marca solo `repo` (full control).
5. Generate token. **Copia el token; no lo veras de nuevo**.
6. Cuando git pida password, pega el token.

Alternativa: instalar GitHub CLI (`gh auth login`).

---

## 3. Habilitar GitHub Pages

1. En GitHub, ve a tu repo recien creado.
2. Click "Settings" (menu superior).
3. En el sidebar izquierdo: "Pages".
4. Source: "Deploy from a branch".
5. Branch: `main`, folder: `/ (root)`.
6. Click "Save".

GitHub procesara el deploy. Tarda 1-2 minutos la primera vez.

---

## 4. Verificar

1. Espera a que en Settings > Pages aparezca el mensaje verde:
   "Your site is live at https://TU_USUARIO.github.io/linux-ai-academy/"
2. Abre esa URL.
3. Deberias ver el portal con los 4 niveles. Nivel 1 desbloqueado, los demas
   bloqueados hasta progreso.

---

## 5. Actualizar el sitio

Cada vez que cambies algo:

```bash
git add .
git commit -m "Descripcion del cambio"
git push
```

GitHub Pages se actualiza automaticamente en ~1 min tras el push.

---

## Troubleshooting

**El sitio muestra 404:**
- Verifica que `index.html` esta en la raiz del repo (no dentro de un subdirectorio).
- Verifica que la branch en Settings > Pages sea correcta (main).

**Los archivos JS no cargan (consola muestra MIME type errors):**
- GitHub Pages a veces necesita el archivo `.nojekyll` (vacio) en la raiz.
- Este proyecto YA lo incluye. Verifica que `.nojekyll` esta en el repo:
  `git ls-files | grep nojekyll`

**Las imports ES6 dan 404 (`failed to fetch dynamically imported module`):**
- GitHub Pages sirve los archivos como estaticos. Si los imports usan rutas
  relativas (`./shared/...`, `../shared/...`), funcionan.
- Si por error usaste rutas absolutas (`/shared/...`), GitHub Pages
  intentara `https://TU_USUARIO.github.io/shared/...` (sin el repo) y dara 404.
- Este proyecto YA usa rutas relativas. Si añadiste algo, verifica.

**El progreso no persiste:**
- Es esperado en primera carga. Verifica que ves el portal y que `localStorage`
  no esta deshabilitado en tu navegador.
- En modo incognito el progreso no persiste entre sesiones.

**Quiero cambiar el dominio (custom domain):**
- En Settings > Pages, anade Custom domain (ej. `kolh.dev`).
- Configura un CNAME en tu DNS apuntando a `TU_USUARIO.github.io`.
- Espera unos minutos a que se propague.

---

## Alternativas si NO quieres GitHub Pages

- **Cloudflare Pages**: import desde el repo de GitHub. Builds automaticos.
- **Netlify**: similar, drag-and-drop o git connect.
- **Tu propio Rocky con Caddy**: el ejemplo del Nivel 3 te sirve para hostearlo en LAN.

---

## Privacidad: que se publica

Todo lo que hagas commit es publico (en repo public). Antes de hacer push,
revisa que no hayas commiteado:

- Archivos `.env`
- Tokens / claves SSH
- Notas personales

El `.gitignore` del proyecto excluye lo obvio, pero **revisa siempre con
`git status` antes de cada push**.
