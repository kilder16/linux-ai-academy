/* which - Localiza un comando ejecutable buscando en PATH */
export function which(args, flags, shell, fs, term) {
  if (!args.length) {
    term.writeln('Usage: which command...');
    return 1;
  }
  const pathDirs = (shell.env.PATH || '/usr/bin:/bin').split(':').filter(Boolean);

  let exit = 0;
  for (const cmd of args) {
    let found = null;
    for (const d of pathDirs) {
      const candidate = d === '/' ? '/' + cmd : d + '/' + cmd;
      if (fs.exists(candidate)) {
        const stat = fs.stat(candidate);
        if (stat.type === 'file' && /x/.test(stat.perms)) {
          found = candidate;
          break;
        }
      }
    }
    if (found) {
      term.writeln(found);
    } else {
      term.writeln(`/usr/bin/which: no ${cmd} in (${shell.env.PATH || ''})`);
      exit = 1;
    }
  }
  return exit;
}
