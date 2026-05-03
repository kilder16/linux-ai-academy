/* Generador de escenarios para el Nivel 4. node _generate.js */
const fs = require('fs');
const path = require('path');
const DIR = __dirname;

const scenarios = [
  ['ejercicio-4.1.3-01-manual', 'Practica real: fail2ban + jail SSH.', {}],
  ['ejercicio-4.2.2-01-manual', 'Practica real: rsync --link-dest snapshots.', {}],
  ['ejercicio-4.3.2-01-manual', 'Practica real: instalar k3s y verificar.', {}],
  ['ejercicio-4.3.4-01-manual', 'Practica real: Helm + kube-prometheus-stack.', {}],
  ['ejercicio-4.7.1-01-proyecto', 'Proyecto final del Nivel 4: plataforma multi-modelo SEDAPAL.', {}]
];

if (!fs.existsSync(DIR)) fs.mkdirSync(DIR, { recursive: true });
let count = 0;
for (const [id, descripcion, opts] of scenarios) {
  const data = Object.assign({ id, descripcion }, opts);
  fs.writeFileSync(path.join(DIR, `${id}.json`), JSON.stringify(data, null, 2), 'utf-8');
  count++;
}
console.log(`Generated ${count} scenario files in ${DIR}`);
