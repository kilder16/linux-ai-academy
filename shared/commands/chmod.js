/* chmod - Cambia permisos
   Modos soportados:
     - Numerico: 755, 0644, 600
     - Simbolico: u+x, go-w, a=r, u+x,g+w (combinaciones con coma)
   Flags: -R (recursivo), -v (verbose) */
import { applySymbolic, modeNumericToSymbolic, walkRecursive } from './_helpers.js';

export function chmod(args, flags, shell, fs, term) {
  if (args.length < 2) {
    term.writeln('chmod: missing operand');
    term.writeln("Try 'chmod --help' for more information.");
    return 1;
  }

  const mode = args[0];
  const paths = args.slice(1);
  const recursive = flags.R || flags.recursive;
  const verbose = flags.v || flags.verbose;
  const isNumeric = /^[0-7]{1,4}$/.test(mode);

  let exit = 0;

  function applyTo(p, stat) {
    let newPerms;
    if (isNumeric) {
      newPerms = modeNumericToSymbolic(mode);
    } else {
      newPerms = applySymbolic(stat.perms, mode);
      if (!newPerms) {
        term.writeln(`chmod: invalid mode: '${mode}'`);
        return false;
      }
    }
    const r = fs.chmod(p, newPerms);
    if (!r.ok) {
      term.writeln(`chmod: changing permissions of '${p}': ${r.error}`);
      return false;
    }
    if (verbose) {
      term.writeln(`mode of '${p}' changed to ${newPerms}`);
    }
    return true;
  }

  for (const arg of paths) {
    const path = fs.resolvePath(arg, shell.cwd);
    if (!fs.exists(path)) {
      term.writeln(`chmod: cannot access '${arg}': No such file or directory`);
      exit = 1;
      continue;
    }

    if (recursive) {
      let aborted = false;
      walkRecursive(fs, path, (p, stat) => {
        if (aborted) return;
        if (!applyTo(p, stat)) aborted = true;
      });
      if (aborted) exit = 1;
    } else {
      if (!applyTo(path, fs.stat(path))) exit = 1;
    }
  }
  return exit;
}
