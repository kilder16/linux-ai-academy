/* cp - Copia archivos y/o directorios
   Flags: -r/-R (recursivo), -f (force), -i (interactivo, ignorado), -v (verbose) */
export function cp(args, flags, shell, fs, term) {
  if (args.length < 2) {
    if (args.length === 0) {
      term.writeln('cp: missing file operand');
    } else {
      term.writeln(`cp: missing destination file operand after '${args[0]}'`);
    }
    return 1;
  }

  const recursive = flags.r || flags.R || flags.recursive;
  const verbose = flags.v || flags.verbose;
  const sources = args.slice(0, -1);
  const dst = args[args.length - 1];
  const dstPath = fs.resolvePath(dst, shell.cwd);
  const dstStat = fs.stat(dstPath);
  const dstIsDir = dstStat && dstStat.type === 'dir';

  if (sources.length > 1 && !dstIsDir) {
    term.writeln(`cp: target '${dst}' is not a directory`);
    return 1;
  }

  let exit = 0;
  for (const src of sources) {
    const srcPath = fs.resolvePath(src, shell.cwd);
    if (!fs.exists(srcPath)) {
      term.writeln(`cp: cannot stat '${src}': No such file or directory`);
      exit = 1;
      continue;
    }
    const srcStat = fs.stat(srcPath);
    if (srcStat.type === 'dir' && !recursive) {
      term.writeln(`cp: -r not specified; omitting directory '${src}'`);
      exit = 1;
      continue;
    }
    const r = fs.cp(srcPath, dstPath, { recursive });
    if (!r.ok) {
      term.writeln(`cp: cannot copy '${src}' to '${dst}': ${r.error}`);
      exit = 1;
      continue;
    }
    if (verbose) {
      term.writeln(`'${src}' -> '${dst}'`);
    }
  }
  return exit;
}
