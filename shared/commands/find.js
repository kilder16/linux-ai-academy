/* find - Busca archivos recursivamente
   Sintaxis: find [path] [-name "patron"] [-type f|d|l]
   Soporta globs basicos en -name (* y ?).
   Sin filtros, lista todo bajo path. */
export function find(args, flags, shell, fs, term) {
  let startArg = '.';
  let nameGlob = null;
  let typeFilter = null;

  // Parser ad-hoc: primer arg posicional es el path; luego pares -name X / -type X
  let i = 0;
  if (args.length > 0 && !args[0].startsWith('-')) {
    startArg = args[0];
    i = 1;
  }
  while (i < args.length) {
    const a = args[i];
    if (a === '-name' && i + 1 < args.length) {
      nameGlob = args[i + 1];
      i += 2;
    } else if (a === '-type' && i + 1 < args.length) {
      typeFilter = args[i + 1];
      i += 2;
    } else {
      term.writeln(`find: unknown predicate '${a}'`);
      return 1;
    }
  }

  const startAbs = fs.resolvePath(startArg, shell.cwd);
  if (!fs.exists(startAbs)) {
    term.writeln(`find: '${startArg}': No such file or directory`);
    return 1;
  }

  const re = nameGlob ? globToRegex(nameGlob) : null;

  function walk(absPath, displayPath) {
    const stat = fs.stat(absPath);
    if (!stat) return;

    const name = absPath.split('/').filter(Boolean).pop() || '/';

    let ok = true;
    if (re && !re.test(name)) ok = false;
    if (typeFilter) {
      const t = stat.type === 'dir' ? 'd' : stat.type === 'symlink' ? 'l' : 'f';
      if (t !== typeFilter) ok = false;
    }
    if (ok) term.writeln(displayPath);

    if (stat.type === 'dir') {
      const entries = fs.list(absPath);
      if (!entries) return;
      for (const e of entries) {
        const childAbs = absPath === '/' ? '/' + e.name : absPath + '/' + e.name;
        let childDisp;
        if (displayPath === '/') childDisp = '/' + e.name;
        else if (displayPath === '.') childDisp = './' + e.name;
        else childDisp = displayPath + '/' + e.name;
        walk(childAbs, childDisp);
      }
    }
  }

  walk(startAbs, startArg);
  return 0;
}

// Convierte glob shell (* ?) a RegExp
function globToRegex(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') re += '.*';
    else if (c === '?') re += '.';
    else if (/[a-zA-Z0-9_-]/.test(c)) re += c;
    else re += '\\' + c;
  }
  return new RegExp('^' + re + '$');
}
