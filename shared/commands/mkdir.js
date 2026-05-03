/* mkdir - Crea directorios
   Flags: -p (crea padres si no existen, no falla si ya existe), -m MODE */
import { modeNumericToSymbolic } from './_helpers.js';

export function mkdir(args, flags, shell, fs, term) {
  if (!args.length) {
    term.writeln("mkdir: missing operand");
    term.writeln("Try 'mkdir --help' for more information.");
    return 1;
  }
  const recursive = flags.p || flags.parents;
  let perms = 'rwxr-xr-x';
  if (flags.m && typeof flags.m === 'string' && /^[0-7]{1,4}$/.test(flags.m)) {
    perms = modeNumericToSymbolic(flags.m);
  }

  let exit = 0;
  for (const arg of args) {
    const path = fs.resolvePath(arg, shell.cwd);
    // Con -p, si ya existe es OK
    if (recursive && fs.exists(path) && fs.stat(path).type === 'dir') continue;

    const r = fs.mkdir(path, { recursive, owner: shell.user, group: shell.user, perms });
    if (!r.ok) {
      if (r.error === 'file exists') {
        term.writeln(`mkdir: cannot create directory '${arg}': File exists`);
      } else if (r.error === 'parent does not exist') {
        term.writeln(`mkdir: cannot create directory '${arg}': No such file or directory`);
      } else {
        term.writeln(`mkdir: cannot create directory '${arg}': ${r.error}`);
      }
      exit = 1;
    }
  }
  return exit;
}
