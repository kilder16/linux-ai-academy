/* rmdir - Borra directorios vacios
   Flags: -p (borrar tambien padres si quedan vacios) */
export function rmdir(args, flags, shell, fs, term) {
  if (!args.length) {
    term.writeln("rmdir: missing operand");
    return 1;
  }
  const removeParents = flags.p || flags.parents;

  let exit = 0;
  for (const arg of args) {
    const path = fs.resolvePath(arg, shell.cwd);
    const r = fs.rmdir(path);
    if (!r.ok) {
      if (r.error === 'no such file or directory') {
        term.writeln(`rmdir: failed to remove '${arg}': No such file or directory`);
      } else if (r.error === 'not a directory') {
        term.writeln(`rmdir: failed to remove '${arg}': Not a directory`);
      } else if (r.error === 'directory not empty') {
        term.writeln(`rmdir: failed to remove '${arg}': Directory not empty`);
      } else {
        term.writeln(`rmdir: failed to remove '${arg}': ${r.error}`);
      }
      exit = 1;
      continue;
    }

    if (removeParents) {
      // Subir intentando borrar padres vacios
      let cur = path;
      while (true) {
        const idx = cur.lastIndexOf('/');
        if (idx <= 0) break;
        cur = cur.slice(0, idx);
        const stat = fs.stat(cur);
        if (!stat || stat.type !== 'dir') break;
        const list = fs.list(cur);
        if (!list || list.length > 0) break;
        const r2 = fs.rmdir(cur);
        if (!r2.ok) break;
      }
    }
  }
  return exit;
}
