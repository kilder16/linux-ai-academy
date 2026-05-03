/* Generador de escenarios para el Nivel 2. node _generate.js */
const fs = require('fs');
const path = require('path');
const DIR = __dirname;

// Contenido de un Dockerfile multi-stage para inspeccion (ej 2.2.2)
const SAMPLE_DOCKERFILE = `# Multi-stage Dockerfile (ejemplo educativo)
FROM golang:1.21 AS builder
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -o /out/server ./cmd/server

FROM gcr.io/distroless/static-debian12 AS runtime
COPY --from=builder /out/server /server
USER nonroot
EXPOSE 8080
ENTRYPOINT ["/server"]
`;

const SAMPLE_COMPOSE = `services:
  db:
    image: postgres:16
    environment:
      POSTGRES_PASSWORD: \${DB_PASSWORD}
    volumes:
      - dbdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 10s
    restart: unless-stopped

  api:
    build: ./api
    depends_on:
      db: { condition: service_healthy }
    environment:
      DATABASE_URL: postgres://postgres:\${DB_PASSWORD}@db:5432/app
    networks: [internal]
    restart: unless-stopped

  nginx:
    image: nginx:1.27
    ports:
      - "8080:80"
    depends_on:
      api: { condition: service_started }
    networks: [internal]
    restart: unless-stopped

volumes:
  dbdata:

networks:
  internal:
`;

const scenarios = [
  // 2.1
  ['ejercicio-2.1.2-01-manual', 'Practica real: instalacion docker-ce y permisos.', {}],

  // 2.2
  ['ejercicio-2.2.2-01', 'Existe /opt/myapp/Dockerfile multi-stage para inspeccionar.',
    { fsExtensions: [
      { type: 'dir', path: '/opt/myapp' },
      { path: '/opt/myapp/Dockerfile', content: SAMPLE_DOCKERFILE, perms: 'rw-r--r--', owner: 'root', group: 'root' }
    ] }],
  ['ejercicio-2.2.2-02', 'Existe /opt/myapp/Dockerfile, vas a contar stages.',
    { fsExtensions: [
      { type: 'dir', path: '/opt/myapp' },
      { path: '/opt/myapp/Dockerfile', content: SAMPLE_DOCKERFILE, perms: 'rw-r--r--', owner: 'root', group: 'root' }
    ] }],
  ['ejercicio-2.2.2-03-manual', 'Practica real: escribir Dockerfile multi-stage Go.', {}],

  // 2.3
  ['ejercicio-2.3.1-01', 'Existe /opt/proyecto/compose.yaml para inspeccionar.',
    { fsExtensions: [
      { type: 'dir', path: '/opt/proyecto' },
      { path: '/opt/proyecto/compose.yaml', content: SAMPLE_COMPOSE, perms: 'rw-r--r--', owner: 'root', group: 'root' }
    ] }],
  ['ejercicio-2.3.1-02', 'Existe /opt/proyecto/compose.yaml, contar servicios.',
    { fsExtensions: [
      { type: 'dir', path: '/opt/proyecto' },
      { path: '/opt/proyecto/compose.yaml', content: SAMPLE_COMPOSE, perms: 'rw-r--r--', owner: 'root', group: 'root' }
    ] }],
  ['ejercicio-2.3.4-01-manual', 'Practica real: levantar stack nginx+postgres con compose.', {}],
  ['ejercicio-2.3.4-02-manual', 'Practica real: stop selectivo y restart.', {}],

  // 2.4
  ['ejercicio-2.4.3-01-manual', 'Practica real: docker volume ls e inspect.', {}],
  ['ejercicio-2.4.3-02-manual', 'Practica real: backup de volume con tar via contenedor.', {}],

  // 2.5
  ['ejercicio-2.5.3-01-manual', 'Practica real: docker network inspect.', {}],
  ['ejercicio-2.5.3-02-manual', 'Practica real: ping entre contenedores por hostname.', {}],

  // 2.6
  ['ejercicio-2.6.3-01-manual', 'Practica real: OOM-killer y limit de memoria.', {}],

  // 2.7
  ['ejercicio-2.7.2-01-manual', 'Practica real: registry local en puerto 5000.', {}],
  ['ejercicio-2.7.3-01-manual', 'Practica real: TLS + htpasswd en registry.', {}],

  // Proyecto final
  ['ejercicio-2.8.1-01-proyecto', 'Proyecto final del Nivel 2: stack Postgres+API+Nginx.', {}]
];

if (!fs.existsSync(DIR)) fs.mkdirSync(DIR, { recursive: true });

let count = 0;
for (const [id, descripcion, opts] of scenarios) {
  const data = Object.assign({ id, descripcion }, opts);
  const out = path.join(DIR, `${id}.json`);
  fs.writeFileSync(out, JSON.stringify(data, null, 2), 'utf-8');
  count++;
}
console.log(`Generated ${count} scenario files in ${DIR}`);
