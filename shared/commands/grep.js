/* grep - Busca patron en archivos
   Por defecto busca como string literal. Con -E o -P usa regex.
   Flags: -i (case insensitive), -n (numero de linea), -v (invertir),
          -l (solo nombres de archivos con match), -c (cuenta de matches),
          -E (regex extendida)
   Sintaxis: grep PATTERN file [file...] */
import { ANSI } from '../terminal.js';

export function grep(args, flags, shell, fs, term) {
  if (args.length < 1) {
    term.writeln('Usage: grep [OPTIONS] PATTERN [FILE]...');
    return 2;
  }

  const pattern = args[0];
  const files = args.slice(1);
  const ignoreCase = flags.i;
  const showLineNumbers = flags.n;
  const invert = flags.v;
  const filesOnly = flags.l;
  const countOnly = flags.c;
  const useRegex = flags.E || flags.P;

  if (!files.length) {
    // Sin archivos leeria stdin; no soportado
    return 0;
  }

  let exit = 1;  // 1 = no matches; 0 = al menos un match
  let re = null;
  if (useRegex) {
    try {
      re = new RegExp(pattern, ignoreCase ? 'i' : '');
    } catch (e) {
      term.writeln(`grep: invalid regex pattern: ${e.message}`);
      return 2;
    }
  }

  for (const arg of files) {
    const path = fs.resolvePath(arg, shell.cwd);
    if (!fs.exists(path)) {
      term.writeln(`grep: ${arg}: No such file or directory`);
      exit = 2;
      continue;
    }
    const stat = fs.stat(path);
    if (stat.type === 'dir') {
      term.writeln(`grep: ${arg}: Is a directory`);
      continue;
    }

    const content = fs.read(path) || '';
    const lines = content.split('\n');
    if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();

    const matches = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      let matched;
      if (useRegex) {
        matched = re.test(line);
      } else if (ignoreCase) {
        matched = line.toLowerCase().includes(pattern.toLowerCase());
      } else {
        matched = line.includes(pattern);
      }
      if (invert) matched = !matched;
      if (matched) matches.push({ lineNo: i + 1, line });
    }

    if (matches.length > 0) exit = 0;

    if (filesOnly) {
      if (matches.length > 0) term.writeln(arg);
    } else if (countOnly) {
      const prefix = files.length > 1 ? `${arg}:` : '';
      term.writeln(`${prefix}${matches.length}`);
    } else {
      const prefix = files.length > 1 ? `${arg}:` : '';
      for (const m of matches) {
        // Resaltar el match (sin regex, search literal)
        let highlighted = m.line;
        if (!useRegex) {
          const flagsRegex = ignoreCase ? 'gi' : 'g';
          try {
            const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            highlighted = m.line.replace(new RegExp(escaped, flagsRegex), s => `${ANSI.brightRed}${s}${ANSI.reset}`);
          } catch (e) { /* fallback: no highlight */ }
        }
        const lineNoPart = showLineNumbers ? `${m.lineNo}:` : '';
        term.writeln(prefix + lineNoPart + highlighted);
      }
    }
  }
  return exit;
}
