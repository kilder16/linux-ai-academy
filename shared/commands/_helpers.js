/* ==========================================================================
   Helpers compartidos por los comandos
   ========================================================================== */

import { ANSI } from '../terminal.js';

export const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

// Formatea epoch seconds como "May  3 02:30" (reciente) o "May  3  2024" (viejo)
export function formatTime(epoch) {
  const d = new Date(epoch * 1000);
  const m = MONTHS[d.getMonth()];
  const day = String(d.getDate()).padStart(2, ' ');
  const sixMonthsSec = 180 * 24 * 3600;
  const ageSec = (Date.now() / 1000) - epoch;
  if (ageSec > sixMonthsSec || ageSec < -sixMonthsSec) {
    return `${m} ${day}  ${d.getFullYear()}`;
  }
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${m} ${day} ${hh}:${mm}`;
}

// Caracter de tipo: d (dir), l (symlink), - (file)
export function typeChar(type) {
  if (type === 'dir') return 'd';
  if (type === 'symlink') return 'l';
  return '-';
}

// String de 10 chars: tipo + 9 chars de perms
export function formatLongPerms(entry) {
  return typeChar(entry.type) + entry.perms;
}

// Tamaño legible: 1024 -> "1.0K", 1048576 -> "1.0M"
export function humanSize(n) {
  const units = ['','K','M','G','T'];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  if (i === 0) return String(n);
  return v.toFixed(1) + units[i];
}

// Aplica color ANSI al nombre segun tipo y permisos
export function colorizeName(entry) {
  if (entry.type === 'dir') return `${ANSI.bold}${ANSI.brightBlue}${entry.name}${ANSI.reset}`;
  if (entry.type === 'symlink') return `${ANSI.cyan}${entry.name}${ANSI.reset}`;
  if (entry.perms && /x/.test(entry.perms)) return `${ANSI.green}${entry.name}${ANSI.reset}`;
  return entry.name;
}

// Path utilities
export function dirname(path) {
  if (path === '/' || !path) return '/';
  const parts = path.split('/').filter(Boolean);
  parts.pop();
  return parts.length ? '/' + parts.join('/') : '/';
}

export function basename(path) {
  if (path === '/') return '/';
  const parts = path.split('/').filter(Boolean);
  return parts[parts.length - 1] || '/';
}

// Convierte modo numerico ('755', '0755') a string simbolico ('rwxr-xr-x')
export function modeNumericToSymbolic(mode) {
  const n = parseInt(mode.slice(-3), 8);
  const triples = [(n >> 6) & 7, (n >> 3) & 7, n & 7];
  return triples.map(t =>
    (t & 4 ? 'r' : '-') + (t & 2 ? 'w' : '-') + (t & 1 ? 'x' : '-')
  ).join('');
}

// Aplica modo simbolico (ej: 'u+x', 'go-w', 'a=r', 'u+x,g+w') a un perm string actual
export function applySymbolic(current, modeStr) {
  if (current.length !== 9) return null;
  const triples = [
    [current[0], current[1], current[2]],
    [current[3], current[4], current[5]],
    [current[6], current[7], current[8]]
  ];

  const ops = modeStr.split(',');
  for (const op of ops) {
    const m = op.match(/^([ugoa]*)([+\-=])([rwx]*)$/);
    if (!m) return null;
    let who = m[1] || 'a';
    const operator = m[2];
    const perms = m[3];
    if (who === 'a') who = 'ugo';

    for (const w of who) {
      const idx = w === 'u' ? 0 : w === 'g' ? 1 : 2;
      const t = triples[idx];
      if (operator === '=') {
        t[0] = perms.includes('r') ? 'r' : '-';
        t[1] = perms.includes('w') ? 'w' : '-';
        t[2] = perms.includes('x') ? 'x' : '-';
      } else if (operator === '+') {
        if (perms.includes('r')) t[0] = 'r';
        if (perms.includes('w')) t[1] = 'w';
        if (perms.includes('x')) t[2] = 'x';
      } else if (operator === '-') {
        if (perms.includes('r')) t[0] = '-';
        if (perms.includes('w')) t[1] = '-';
        if (perms.includes('x')) t[2] = '-';
      }
    }
  }

  return triples.map(t => t.join('')).join('');
}

// Walk recursivo de un path (para chmod -R, rm -r, chown -R)
export function walkRecursive(fs, path, callback) {
  const stat = fs.stat(path);
  if (!stat) return;
  callback(path, stat);
  if (stat.type === 'dir') {
    const entries = fs.list(path);
    if (!entries) return;
    for (const e of entries) {
      const childPath = path === '/' ? '/' + e.name : path + '/' + e.name;
      walkRecursive(fs, childPath, callback);
    }
  }
}
