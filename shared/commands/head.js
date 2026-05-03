/* head - Muestra las primeras N lineas (default 10)
   Soporta: head file, head -n N file, head N file (cuando -n esta presente como flag) */
export function head(args, flags, shell, fs, term) {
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

  if (!files.length) return 0;

  let exit = 0;
  for (let fi = 0; fi < files.length; fi++) {
    const arg = files[fi];
    const path = fs.resolvePath(arg, shell.cwd);
    if (!fs.exists(path)) {
      term.writeln(`head: cannot open '${arg}' for reading: No such file or directory`);
      exit = 1;
      continue;
    }
    const stat = fs.stat(path);
    if (stat.type === 'dir') {
      term.writeln(`head: error reading '${arg}': Is a directory`);
      exit = 1;
      continue;
    }
    const content = fs.read(path) || '';
    const lines = content.split('\n');
    const trailing = lines.length > 0 && lines[lines.length - 1] === '';
    const visible = trailing ? lines.slice(0, -1) : lines;
    const slice = visible.slice(0, n);

    if (files.length > 1) {
      if (fi > 0) term.writeln('');
      term.writeln(`==> ${arg} <==`);
    }
    if (slice.length) term.write(slice.join('\n') + '\n');
  }
  return exit;
}
