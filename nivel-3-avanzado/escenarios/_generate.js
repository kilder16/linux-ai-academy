/* Generador de escenarios para el Nivel 3. node _generate.js */
const fs = require('fs');
const path = require('path');
const DIR = __dirname;

const scenarios = [
  ['ejercicio-3.1.2-01-manual', 'Practica real: setup VirtualBox/KVM o Rocky bare-metal con GPU.', {}],
  ['ejercicio-3.1.3-01-manual', 'Practica real: nvidia-smi funcional.', {}],
  ['ejercicio-3.1.4-01-manual', 'Practica real: nvidia-container-toolkit + docker run --gpus all.', {}],
  ['ejercicio-3.2.4-01-manual', 'Practica real: levantar Ollama con GPU.', {}],
  ['ejercicio-3.2.4-02-manual', 'Practica real: API HTTP de Ollama con curl.', {}],
  ['ejercicio-3.3.2-01-manual', 'Practica real: Qdrant standalone con coleccion test.', {}],
  ['ejercicio-3.4.2-01-manual', 'Practica real: Open WebUI + Ollama via compose.', {}],
  ['ejercicio-3.4.2-02-manual', 'Practica real: RAG con PDF en Open WebUI.', {}],
  ['ejercicio-3.5.1-01-manual', 'Practica real: Caddy con tls internal.', {}],
  ['ejercicio-3.6.1-01-manual', 'Practica real: Prometheus + Grafana + nvidia-exporter.', {}],
  ['ejercicio-3.7.1-01-proyecto', 'Proyecto final del Nivel 3: RAG completo en Rocky.', {}]
];

if (!fs.existsSync(DIR)) fs.mkdirSync(DIR, { recursive: true });
let count = 0;
for (const [id, descripcion, opts] of scenarios) {
  const data = Object.assign({ id, descripcion }, opts);
  fs.writeFileSync(path.join(DIR, `${id}.json`), JSON.stringify(data, null, 2), 'utf-8');
  count++;
}
console.log(`Generated ${count} scenario files in ${DIR}`);
