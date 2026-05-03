# Proyecto Final - Nivel 2: Stack Postgres + API + Nginx con docker-compose

> Despliega un stack productivo donde solo Nginx expone al host. La API y la
> base de datos viven en una network privada. Healthchecks, restart policies,
> volumes named, todo orquestado con un compose.yaml.

**Tiempo estimado:** 3-5 horas
**Donde:** En tu Rocky Linux 9 con docker-ce instalado (Nivel 2 modulo 2.1).

---

## Objetivo

Tres contenedores:

```
              [Internet/LAN]
                    |
                    v
          +------------------+
          |  nginx :8080->80 |   <-- unico puerto al host
          +--------+---------+
                   |  network: internal
                   v
          +------------------+
          |   api :8080      |
          +--------+---------+
                   |  network: internal
                   v
          +------------------+
          |  db :5432        |   <-- volume named persistente
          +------------------+
```

Restricciones:
- Solo nginx tiene `ports:` publicado.
- DB no es accesible desde fuera del stack.
- Cada servicio tiene healthcheck que pasa.
- `restart: unless-stopped` en los tres.
- Datos de DB en volume named (no se pierden al `docker compose down`).

---

## Stack tecnologico sugerido

- DB: **postgres:16**
- API: **Node.js 20 con Express** (la mas rapida; usa Spring Boot si lo prefieres)
- Reverse proxy: **nginx:1.27**

Si eliges Spring Boot, la lectura del proyecto sigue valida; solo cambia el
build context y la imagen base de la API.

---

## Estructura del proyecto

```
mi-stack/
├── compose.yaml
├── .env                     (NO commit; en .gitignore)
├── nginx/
│   └── nginx.conf
└── api/
    ├── Dockerfile
    ├── package.json
    ├── package-lock.json
    └── src/
        ├── index.js
        └── db.js
```

---

## Pasos detallados

### 1. Crear la API (Node + Express)

`api/package.json`:

```json
{
  "name": "kolh-api",
  "version": "1.0.0",
  "main": "src/index.js",
  "scripts": { "start": "node src/index.js" },
  "dependencies": {
    "express": "^4.21.0",
    "pg": "^8.13.0"
  }
}
```

`api/src/db.js`:

```js
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
async function init() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS items (id SERIAL PRIMARY KEY, name TEXT NOT NULL);
    INSERT INTO items (name) SELECT 'demo' WHERE NOT EXISTS (SELECT 1 FROM items);
  `);
}
module.exports = { pool, init };
```

`api/src/index.js`:

```js
const express = require('express');
const { pool, init } = require('./db');

const app = express();
app.use(express.json());

app.get('/healthz', (_, res) => res.json({ ok: true }));
app.get('/api/items', async (_, res) => {
  const r = await pool.query('SELECT id, name FROM items ORDER BY id');
  res.json(r.rows);
});

const port = process.env.PORT || 8080;
init()
  .then(() => app.listen(port, () => console.log(`api listening on ${port}`)))
  .catch((e) => { console.error('db init failed', e); process.exit(1); });
```

### 2. Dockerfile multi-stage para la API

`api/Dockerfile`:

```dockerfile
FROM node:20-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:20-bookworm-slim AS runtime
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY src ./src
ENV NODE_ENV=production
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://localhost:8080/healthz || exit 1
CMD ["node", "src/index.js"]
```

### 3. nginx.conf

`nginx/nginx.conf`:

```nginx
events {}
http {
  upstream api {
    server api:8080;
  }
  server {
    listen 80;
    location /healthz {
      access_log off;
      return 200 "ok\n";
    }
    location /api/ {
      proxy_pass http://api/api/;
      proxy_set_header Host $host;
      proxy_set_header X-Real-IP $remote_addr;
    }
    location / {
      return 200 "kolh stack: nginx -> api -> db\n";
      add_header Content-Type text/plain;
    }
  }
}
```

### 4. compose.yaml

```yaml
services:
  db:
    image: postgres:16
    environment:
      POSTGRES_PASSWORD: ${DB_PASSWORD}
      POSTGRES_USER: postgres
      POSTGRES_DB: app
    volumes:
      - dbdata:/var/lib/postgresql/data
    networks: [internal]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres -d app"]
      interval: 10s
      timeout: 3s
      retries: 5
      start_period: 10s
    restart: unless-stopped

  api:
    build: ./api
    environment:
      DATABASE_URL: postgres://postgres:${DB_PASSWORD}@db:5432/app
    depends_on:
      db: { condition: service_healthy }
    networks: [internal]
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://localhost:8080/healthz"]
      interval: 30s
      timeout: 3s
      retries: 3
      start_period: 10s
    restart: unless-stopped

  nginx:
    image: nginx:1.27
    ports:
      - "8080:80"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
    depends_on:
      api: { condition: service_healthy }
    networks: [internal]
    healthcheck:
      test: ["CMD", "curl", "-fsS", "http://localhost/healthz"]
      interval: 30s
      timeout: 3s
      retries: 3
      start_period: 5s
    restart: unless-stopped

volumes:
  dbdata:

networks:
  internal:
```

### 5. .env

```
DB_PASSWORD=cambiame-por-algo-fuerte
```

Y agregalo al `.gitignore`.

### 6. Levantar y verificar

```bash
cd mi-stack/
docker compose up -d --build
docker compose ps               # los tres deben ser 'healthy'
curl http://localhost:8080/                  # nginx default
curl http://localhost:8080/api/items         # JSON con [{id:1,name:"demo"}]
docker compose logs -f api                   # observa actividad
```

### 7. Verificar la network privada

```bash
docker network inspect mi-stack_internal     # los 3 contenedores estan listados
docker compose exec nginx getent hosts api   # resuelve a IP interna
docker compose exec api getent hosts db
# desde host: el puerto 5432 NO esta accesible
ss -ltn | grep 5432                          # nada (db NO publica)
```

### 8. Verificar persistencia

```bash
docker compose down
docker volume ls | grep dbdata               # sigue ahi
docker compose up -d
curl http://localhost:8080/api/items         # los datos siguen
```

---

## Checklist de validacion

- [ ] `compose.yaml` tiene exactamente 3 servicios.
- [ ] Solo `nginx` tiene `ports:` (8080:80).
- [ ] DB y API estan unicamente en network `internal`.
- [ ] Cada servicio define `healthcheck` y los tres aparecen como `healthy`
      en `docker compose ps`.
- [ ] Los tres tienen `restart: unless-stopped`.
- [ ] Volume named `dbdata` sobrevive a `docker compose down`.
- [ ] API conecta a postgres usando hostname `db` (no IP).
- [ ] Nginx hace reverse proxy a `api:8080`.
- [ ] `curl http://localhost:8080/api/items` devuelve 200 con JSON.
- [ ] Desde otra maquina de la LAN: `curl http://<rocky-ip>:8080/api/items`
      tambien funciona.
- [ ] El puerto 5432 NO esta accesible desde el host (`ss -ltn` no lo lista).
- [ ] Tu README explica POR QUE de cada decision (no solo que).

---

## Cuando este OK

Marca completado el ejercicio en la leccion 2.8.1 en el navegador.

---

## Troubleshooting

**API se reinicia en bucle:**
- `docker compose logs api` para ver el error.
- Tipico: DB no esta lista. Confirma `condition: service_healthy` y healthcheck en db.

**nginx no arranca:**
- `docker compose logs nginx`. Casi siempre sintaxis en nginx.conf.
- Test: `docker run --rm -v $PWD/nginx/nginx.conf:/etc/nginx/nginx.conf:ro nginx:1.27 nginx -t`.

**No accesible desde la LAN:**
- Firewalld bloquea el puerto. `sudo firewall-cmd --add-port=8080/tcp --permanent && sudo firewall-cmd --reload`.

**Permisos en bind mount nginx.conf:**
- SELinux puede bloquear. Para volumen bind como ro en compose, agrega `:Z` al final: `./nginx/nginx.conf:/etc/nginx/nginx.conf:ro,Z`.
