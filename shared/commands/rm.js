/* rm - Borra archivos y/o directorios
   Flags: -r/-R (recursivo), -f (force, ignora errores y inexistentes), -d (borra dirs vacios)
   Proteccion: rechaza '/' (incluso con -rf, como rm de Rocky moderno) */
export function rm(args, flags, shell, fs, term) {
  const recursive = flags.r || flags.R || flags.recursive;
  const force = flags.f || flags.force;
  const dirOk = flags.d;

  if (!args.length) {
    if (force) return 0;
    term.writeln('rm: missing operand');
    return 1;
  }

  let exit = 0;
  for (const arg of args) {
    const path = fs.resolvePath(arg, shell.cwd);

    if (path === '/') {
      term.writeln(`rm: it is dangerous to operate recursively on '/'`);
      term.writeln(`rm: use --no-preserve-root to override this failsafe`);
      exit = 1;
      continue;
    }

    if (!fs.exists(path)) {
      if (!force) {
        term.writeln(`rm: cannot remove '${arg}': No such file or directory`);
        exit = 1;
      }
      continue;
    }

    const stat = fs.stat(path);
    if (stat.type === 'dir') {
      if (!recursive && !dirOk) {
        term.writeln(`rm: cannot remove '${arg}': Is a directory`);
        exit = 1;
        continue;
      }
      if (dirOk && !recursive) {
        const list = fs.list(path);
        if (list && list.length > 0) {
          term.writeln(`rm: cannot remove '${arg}': Directory not empty`);
          exit = 1;
          continue;
        }
      }
    }

    const r = fs.rm(path, { recursive: recursive || dirOk });
    if (!r.ok) {
      if (!force) {
        term.writeln(`rm: cannot remove '${arg}': ${r.error}`);
        exit = 1;
      }
    }
  }
  return exit;
}
