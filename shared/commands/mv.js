/* mv - Mueve o renombra archivos/directorios
   Flags: -f (force), -n (no overwrite), -v (verbose) */
export function mv(args, flags, shell, fs, term) {
  if (args.length < 2) {
    if (args.length === 0) {
      term.writeln('mv: missing file operand');
    } else {
      term.writeln(`mv: missing destination file operand after '${args[0]}'`);
    }
    return 1;
  }

  const noClobber = flags.n;
  const verbose = flags.v || flags.verbose;
  const sources = args.slice(0, -1);
  const dst = args[args.length - 1];
  const dstPath = fs.resolvePath(dst, shell.cwd);
  const dstStat = fs.stat(dstPath);
  const dstIsDir = dstStat && dstStat.type === 'dir';

  if (sources.length > 1 && !dstIsDir) {
    term.writeln(`mv: target '${dst}' is not a directory`);
    return 1;
  }

  let exit = 0;
  for (const src of sources) {
    const srcPath = fs.resolvePath(src, shell.cwd);
    if (!fs.exists(srcPath)) {
      term.writeln(`mv: cannot stat '${src}': No such file or directory`);
      exit = 1;
      continue;
    }

    // Si destino existe y -n, saltar
    let finalDst = dstPath;
    if (dstIsDir) {
      const name = src.split('/').filter(Boolean).pop();
      finalDst = (dstPath === '/' ? '' : dstPath) + '/' + name;
    }
    if (noClobber && fs.exists(finalDst)) continue;

    const r = fs.mv(srcPath, dstPath);
    if (!r.ok) {
      term.writeln(`mv: cannot move '${src}' to '${dst}': ${r.error}`);
      exit = 1;
      continue;
    }
    if (verbose) {
      term.writeln(`renamed '${src}' -> '${dst}'`);
    }
  }
  return exit;
}
