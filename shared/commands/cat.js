/* cat - Concatena y muestra archivos
   Flags: -n (numerar lineas), -E (mostrar $ al final de cada linea) */
export function cat(args, flags, shell, fs, term) {
  if (!args.length) {
    // Sin args, bash leeria stdin; aqui simplemente no hacemos nada
    return 0;
  }
  const numberLines = flags.n;
  const showEnds = flags.E;

  let exit = 0;
  let lineNum = 1;

  for (const arg of args) {
    const path = fs.resolvePath(arg, shell.cwd);
    if (!fs.exists(path)) {
      term.writeln(`cat: ${arg}: No such file or directory`);
      exit = 1;
      continue;
    }
    const stat = fs.stat(path);
    if (stat.type === 'dir') {
      term.writeln(`cat: ${arg}: Is a directory`);
      exit = 1;
      continue;
    }
    const content = fs.read(path) || '';

    if (!numberLines && !showEnds) {
      term.write(content);
      continue;
    }

    const lines = content.split('\n');
    const trailing = lines.length > 0 && lines[lines.length - 1] === '';
    const visible = trailing ? lines.slice(0, -1) : lines;
    const out = visible.map(l => {
      let s = showEnds ? l + '$' : l;
      if (numberLines) s = String(lineNum++).padStart(6, ' ') + '  ' + s;
      return s;
    });
    term.write(out.join('\n') + (trailing ? '\n' : ''));
  }
  return exit;
}
