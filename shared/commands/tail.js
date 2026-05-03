/* tail - Muestra las ultimas N lineas (default 10)
   Soporta: tail file, tail -n N file, tail N file
   No soporta -f (follow) en el simulador. */
export function tail(args, flags, shell, fs, term) {
  let n = 10;
  let files = args.slice();

  if (typeof flags.n === 'string' && /^\d+$/.test(flags.n)) {
    n = parseInt(flags.n, 10);
  } else if (flags.n === true && files.length > 0 && /^\d+$/.test(files[0])) {
    n = parseInt(files[0], 10);
    files = files.slice(1);
  } else if (typeof flags.lines === 'string') {
    n = parseInt(flags.lines, 10);
  }

  if (flags.f) {
    term.writeln('tail: -f (follow) no soportado en este simulador');
    return 1;
  }
  if (!files.length) return 0;

  let exit = 0;
  for (let fi = 0; fi < files.length; fi++) {
    const arg = files[fi];
    const path = fs.resolvePath(arg, shell.cwd);
    if (!fs.exists(path)) {
      term.writeln(`tail: cannot open '${arg}' for reading: No such file or directory`);
      exit = 1;
      continue;
    }
    const stat = fs.stat(path);
    if (stat.type === 'dir') {
      term.writeln(`tail: error reading '${arg}': Is a directory`);
      exit = 1;
      continue;
    }
    const content = fs.read(path) || '';
    const lines = content.split('\n');
    const trailing = lines.length > 0 && lines[lines.length - 1] === '';
    const visible = trailing ? lines.slice(0, -1) : lines;
    const slice = visible.slice(-n);

    if (files.length > 1) {
      if (fi > 0) term.writeln('');
      term.writeln(`==> ${arg} <==`);
    }
    if (slice.length) term.write(slice.join('\n') + '\n');
  }
  return exit;
}
