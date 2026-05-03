/*
 * Generador de escenarios para el Nivel 1.
 * Crea un archivo JSON por ejercicio con metadata y, si aplica,
 * shellSnapshot/preExec.
 * Uso (una vez): node _generate.js
 */

const fs = require('fs');
const path = require('path');

const DIR = __dirname;

// Plantilla de shellSnapshot completo (consistente con shellState del runtime)
function shellSnap({ cwd = '/home/kolh', isRoot = false } = {}) {
  return {
    cwd,
    user: 'kolh',
    hostname: 'rocky-vm',
    isRoot,
    history: [],
    historyIndex: -1,
    exitCode: 0,
    env: {
      HOME: '/home/kolh',
      USER: 'kolh',
      PATH: '/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin',
      SHELL: '/bin/bash',
      LANG: 'en_US.UTF-8',
      TERM: 'xterm-256color',
      PWD: cwd
    }
  };
}

// Cada entrada: [id, descripcion, opts]
const scenarios = [
  // ----- Modulo 1.1 (5) -----
  ['ejercicio-1.1.3-01', 'Inicio en /home/kolh, FS Rocky por defecto.', {}],
  ['ejercicio-1.1.3-02', 'Inicio en /home/kolh. Vas a navegar a /etc.', {}],
  ['ejercicio-1.1.3-03', 'Empiezas en /etc; debes volver a tu HOME.',
    { shellSnapshot: shellSnap({ cwd: '/etc' }) }],
  ['ejercicio-1.1.3-04', 'Inicio en /home/kolh.', {}],
  ['ejercicio-1.1.3-05', 'Inicio en /home/kolh. Navegaras a /var/log.', {}],

  // ----- Modulo 1.2.1 (5) -----
  ['ejercicio-1.2.1-01', 'Crear /tmp/practica desde cero.', {}],
  ['ejercicio-1.2.1-02', 'Crear cadena de directorios anidados con un solo comando.', {}],
  ['ejercicio-1.2.1-03', 'El directorio /tmp/practica ya existe; crea archivos dentro.',
    { preExec: ['mkdir -p /tmp/practica'] }],
  ['ejercicio-1.2.1-04', 'El directorio /tmp/practica tiene 3 archivos. Borra solo b.txt.',
    { preExec: [
      'mkdir -p /tmp/practica',
      'touch /tmp/practica/a.txt /tmp/practica/b.txt /tmp/practica/c.txt'
    ] }],
  ['ejercicio-1.2.1-05', 'Existe /tmp/proyectos con contenido. Borralo todo recursivamente.',
    { preExec: [
      'mkdir -p /tmp/proyectos/web/static',
      'touch /tmp/proyectos/web/index.html',
      'touch /tmp/proyectos/web/static/style.css'
    ] }],

  // ----- Modulo 1.2.2 (4) -----
  ['ejercicio-1.2.2-01', 'Copiar archivo de /etc a /tmp.', {}],
  ['ejercicio-1.2.2-02', 'Copiar directorio recursivamente.', {}],
  ['ejercicio-1.2.2-03', 'Existe /tmp/version.txt; renombralo.',
    { preExec: ['cp /etc/os-release /tmp/version.txt'] }],
  ['ejercicio-1.2.2-04', 'Existe /tmp/rocky-version.txt; muevelo a documentos.',
    { preExec: ['cp /etc/os-release /tmp/rocky-version.txt'] }],

  // ----- Modulo 1.2.3 (4) -----
  ['ejercicio-1.2.3-01', 'Lectura simple de /etc/hostname.', {}],
  ['ejercicio-1.2.3-02', 'Primeras 5 lineas de /etc/passwd con head.', {}],
  ['ejercicio-1.2.3-03', 'Ultimas 3 lineas de /var/log/messages con tail.', {}],
  ['ejercicio-1.2.3-04', 'Conteo de lineas en /etc/passwd con wc.', {}],

  // ----- Modulo 1.2.4 (5) -----
  ['ejercicio-1.2.4-01', 'Buscar archivos por nombre bajo /etc.', {}],
  ['ejercicio-1.2.4-02', 'Listar solo directorios bajo /etc con find -type.', {}],
  ['ejercicio-1.2.4-03', 'Buscar palabra dentro de /etc/passwd con grep.', {}],
  ['ejercicio-1.2.4-04', 'grep invertido con numero de linea.', {}],
  ['ejercicio-1.2.4-05', 'Localizar ruta de un comando con which.', {}],

  // ----- Modulo 1.3.2 (4) -----
  ['ejercicio-1.3.2-01', 'chmod numerico 644 sobre notas.txt.', {}],
  ['ejercicio-1.3.2-02', 'chmod numerico 755 sobre script.', {}],
  ['ejercicio-1.3.2-03', 'chmod 600 sobre clave SSH.', {}],
  ['ejercicio-1.3.2-04', 'chmod recursivo sobre directorio con archivos.', {}],

  // ----- Modulo 1.3.3 (4) -----
  ['ejercicio-1.3.3-01', 'chmod simbolico u+x.', {}],
  ['ejercicio-1.3.3-02', 'chmod simbolico o-r.', {}],
  ['ejercicio-1.3.3-03', 'Existe /tmp/secret.txt vacio; ponle exactamente rw-r----- con simbolico.',
    { preExec: ['touch /tmp/secret.txt'] }],
  ['ejercicio-1.3.3-04', 'chmod simbolico a+r.', {}],

  // ----- Modulo 1.3.4 (3) - todos requieren root activado -----
  ['ejercicio-1.3.4-01-root', 'Modo root activado. Cambia el grupo de notas.txt a wheel.',
    { shellSnapshot: shellSnap({ isRoot: true }) }],
  ['ejercicio-1.3.4-02-root', 'Modo root activado. Cambia owner y group de /var/www/html/index.html.',
    { shellSnapshot: shellSnap({ isRoot: true }) }],
  ['ejercicio-1.3.4-03-root', 'Modo root activado. chown recursivo de /var/www/html.',
    { shellSnapshot: shellSnap({ isRoot: true }) }],

  // ----- Modulo 1.4.1 (4) -----
  ['ejercicio-1.4.1-01', 'Mostrar uid, gid y grupos del usuario actual.', {}],
  ['ejercicio-1.4.1-02', 'Contar usuarios en /etc/passwd con wc.', {}],
  ['ejercicio-1.4.1-03', 'Buscar usuarios sin shell interactiva con grep.', {}],
  ['ejercicio-1.4.1-04', 'Lectura de /etc/shadow (en simulador no enforce permisos).', {}],

  // ----- Modulo 1.4.2 (1 manual) -----
  ['ejercicio-1.4.2-01-manual', 'Practica en tu Rocky real: useradd + passwd + usermod.', {}],

  // ----- Modulo 1.4.3 (2) -----
  ['ejercicio-1.4.3-01', 'Buscar la linea wheel en /etc/sudoers.', {}],
  ['ejercicio-1.4.3-02-manual', 'Practica en tu Rocky real: drop-in en /etc/sudoers.d.', {}],

  // ----- Modulo 1.5 (mixto) -----
  ['ejercicio-1.5.2-01', 'Inspeccionar CPU via /proc/cpuinfo.', {}],
  ['ejercicio-1.5.2-02', 'Lectura del load average via /proc/loadavg.', {}],
  ['ejercicio-1.5.3-01-manual', 'Practica real: sleep, ps, kill.', {}],
  ['ejercicio-1.5.4-01-manual', 'Practica real: jobs y fg/bg.', {}],

  // ----- Modulo 1.6 (manuales) -----
  ['ejercicio-1.6.2-01-manual', 'Practica real: instalar nginx y arrancarlo con systemctl.', {}],
  ['ejercicio-1.6.3-01-manual', 'Practica real: journalctl con --since y -f.', {}],
  ['ejercicio-1.6.4-01-manual', 'Practica real: crear un .service oneshot.', {}],

  // ----- Modulo 1.7 (manuales) -----
  ['ejercicio-1.7.1-01-manual', 'Practica real: ip addr y ip route.', {}],
  ['ejercicio-1.7.2-01-manual', 'Practica real: ss -tulpn para listeners.', {}],
  ['ejercicio-1.7.3-01-manual', 'Practica real: firewall-cmd --add-service permanente.', {}],

  // ----- Modulo 1.8 (manuales) -----
  ['ejercicio-1.8.1-01-manual', 'Practica real: editar .bashrc con nano y anadir alias.', {}],
  ['ejercicio-1.8.2-01-manual', 'Practica real: vim insert/normal y :wq.', {}],

  // ----- Proyecto final -----
  ['ejercicio-1.9.1-01-proyecto', 'Proyecto final del Nivel 1: disk monitor con systemd + timer.', {}]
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
