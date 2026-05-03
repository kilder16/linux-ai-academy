/* touch - Crea archivos vacios o actualiza mtime
   Flags: -c (no crear si no existe), -a/-m (timestamps; aqui ambos actualizan mtime) */
export function touch(args, flags, shell, fs, term) {
  if (!args.length) {
    term.writeln('touch: missing file operand');
    return 1;
  }
  const noCreate = flags.c || flags['no-create'];

  let exit = 0;
  for (const arg of args) {
    const path = fs.resolvePath(arg, shell.cwd);
    if (fs.exists(path)) {
      const r = fs.touch(path);
      if (!r.ok) {
        term.writeln(`touch: cannot touch '${arg}': ${r.error}`);
        exit = 1;
      }
    } else {
      if (noCreate) continue;
      const r = fs.write(path, '', { owner: shell.user, group: shell.user, perms: 'rw-r--r--' });
      if (!r.ok) {
        term.writeln(`touch: cannot touch '${arg}': ${r.error}`);
        exit = 1;
      }
    }
  }
  return exit;
}
