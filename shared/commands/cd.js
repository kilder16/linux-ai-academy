/* cd - Change Directory
   Soporta: cd, cd ~, cd /path, cd relpath, cd .., cd - (vuelve a OLDPWD) */
export function cd(args, flags, shell, fs, term) {
  let target = args[0];
  if (target == null || target === '') target = shell.env.HOME;

  // cd - vuelve al directorio anterior
  if (target === '-') {
    if (!shell.env.OLDPWD) {
      term.writeln('-bash: cd: OLDPWD not set');
      return 1;
    }
    target = shell.env.OLDPWD;
    term.writeln(target);
  }

  const resolved = fs.resolvePath(target, shell.cwd);
  if (!fs.exists(resolved)) {
    term.writeln(`-bash: cd: ${args[0] || target}: No such file or directory`);
    return 1;
  }
  const stat = fs.stat(resolved);
  if (!stat || stat.type !== 'dir') {
    term.writeln(`-bash: cd: ${args[0] || target}: Not a directory`);
    return 1;
  }

  shell.env.OLDPWD = shell.cwd;
  shell.cwd = resolved;
  shell.env.PWD = resolved;
  return 0;
}
