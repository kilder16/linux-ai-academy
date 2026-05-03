/* ==========================================================================
   Stubs - Comandos del Nivel 1 que aun no estan implementados
   Devuelven un mensaje claro indicando que vienen en Fase 2.
   ========================================================================== */

const STUB_LIST = [
  // Permisos / propiedad complementarios
  'chgrp', 'umask',

  // Usuarios y grupos (id, groups: implementados en Fase 2)
  'su', 'sudo', 'passwd',
  'useradd', 'userdel', 'usermod', 'groupadd', 'gpasswd',

  // Procesos
  'ps', 'top', 'htop', 'kill', 'pkill', 'jobs', 'bg', 'fg', 'nohup',

  // Servicios
  'systemctl', 'journalctl', 'service',

  // Networking
  'ip', 'ifconfig', 'ss', 'netstat', 'firewall-cmd', 'ping', 'curl', 'wget',

  // Editores
  'nano', 'vi', 'vim',

  // Texto y busqueda (grep, find, which, head, tail, wc: implementados en Fase 2)
  'whereis', 'locate',
  'less', 'more', 'sort', 'uniq', 'cut', 'tr', 'awk', 'sed',

  // Misc / shell builtins extendidos (history: implementado en Fase 2)
  'man', 'export', 'env', 'exit', 'help',
  'tar', 'gzip', 'gunzip', 'zip', 'unzip',
  'date', 'cal', 'uptime', 'uname', 'hostname', 'free', 'df', 'du',
  'mount', 'umount', 'lsblk', 'blkid'
];

function makeStub(name) {
  return function stub(args, flags, shell, fs, term) {
    term.writeln(`${name}: command not yet implemented in this phase, coming in Fase 2`);
    return 1;
  };
}

export const stubs = {};
for (const name of STUB_LIST) {
  stubs[name] = makeStub(name);
}

export const STUB_NAMES = STUB_LIST.slice();
