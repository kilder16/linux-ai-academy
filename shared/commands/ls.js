/* ls - Lista contenido de directorios
   Flags soportados:
     -l (long format)
     -a (incluye . y .. y ocultos)
     -A (incluye ocultos pero NO . ni ..)
     -h (tamaños humanos: 1K, 2.3M)
     -1 (uno por linea)
     -r (orden inverso)
     -t (ordena por mtime, mas reciente primero)
     -R (recursivo)
     -d (lista el directorio en si, no su contenido) */
import { formatTime, formatLongPerms, humanSize, colorizeName } from './_helpers.js';

export function ls(args, flags, shell, fs, term) {
  const paths = args.length ? args : [shell.cwd];
  const showAll = flags.a;
  const showAlmostAll = flags.A;
  const longFormat = flags.l;
  const human = flags.h;
  const oneLine = flags['1'];
  const reverse = flags.r;
  const sortByTime = flags.t;
  const recursive = flags.R;
  const dirAsItself = flags.d;

  let exit = 0;
  const showHeader = paths.length > 1 || recursive;

  function listEntries(displayPath, entries, hasDirHeader) {
    if (sortByTime) entries.sort((a, b) => b.mtime - a.mtime);
    else entries.sort((a, b) => a.name.localeCompare(b.name));
    if (reverse) entries.reverse();

    if (longFormat) {
      let total = 0;
      for (const e of entries) total += Math.max(1, Math.ceil((e.size || 0) / 1024));
      if (hasDirHeader) term.writeln(`total ${total}`);
      for (const e of entries) {
        const perms = formatLongPerms(e);
        const links = '1';
        const owner = (e.owner || 'root').padEnd(8);
        const group = (e.group || 'root').padEnd(8);
        const sz = human ? humanSize(e.size || 0) : String(e.size || 0);
        const size = sz.padStart(human ? 5 : 6);
        const time = formatTime(e.mtime);
        const name = colorizeName(e);
        const arrow = e.type === 'symlink' && e.target ? ` -> ${e.target}` : '';
        term.writeln(`${perms}. ${links} ${owner} ${group} ${size} ${time} ${name}${arrow}`);
      }
    } else if (oneLine) {
      for (const e of entries) term.writeln(colorizeName(e));
    } else {
      // Modo columnas (simplificado: separados por dos espacios)
      const names = entries.map(colorizeName);
      term.writeln(names.join('  '));
    }
  }

  function listOne(displayPath) {
    const resolved = fs.resolvePath(displayPath, shell.cwd);
    if (!fs.exists(resolved)) {
      term.writeln(`ls: cannot access '${displayPath}': No such file or directory`);
      exit = 2;
      return;
    }
    const stat = fs.stat(resolved);

    // Si es archivo, o -d, listar como entrada simple
    if (stat.type !== 'dir' || dirAsItself) {
      const single = [{ name: displayPath, ...stat }];
      listEntries(displayPath, single, false);
      return;
    }

    let entries = fs.list(resolved);
    if (!entries) entries = [];

    if (showAll) {
      const selfStat = fs.stat(resolved);
      const parentResolved = resolved === '/' ? '/' : fs.resolvePath('..', resolved);
      const parentStat = fs.stat(parentResolved) || selfStat;
      entries = [
        { name: '.', ...selfStat },
        { name: '..', ...parentStat },
        ...entries
      ];
    } else if (!showAlmostAll) {
      entries = entries.filter(e => !e.name.startsWith('.'));
    }

    if (showHeader) term.writeln(`${displayPath}:`);
    listEntries(displayPath, entries, /*hasDirHeader=*/longFormat);

    if (recursive) {
      // Solo subdirs reales (excluir . y ..)
      const subdirs = entries.filter(e => e.type === 'dir' && e.name !== '.' && e.name !== '..');
      for (const sd of subdirs) {
        term.writeln('');
        const childPath = displayPath === '/' ? '/' + sd.name : displayPath + '/' + sd.name;
        listOne(childPath);
      }
    }
  }

  for (let i = 0; i < paths.length; i++) {
    if (i > 0) term.writeln('');
    listOne(paths[i]);
  }
  return exit;
}
