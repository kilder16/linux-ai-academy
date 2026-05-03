/* chown - Cambia propietario y/o grupo
   Formato del owner: "user", "user:group", ":group", "user:" (toma el grupo del user)
   Flags: -R (recursivo), -v (verbose)
   Permisos: solo root puede cambiar a otro usuario o cambiar el grupo a uno
             al que el usuario no pertenezca. */
import { walkRecursive } from './_helpers.js';

export function chown(args, flags, shell, fs, term) {
  if (args.length < 2) {
    term.writeln('chown: missing operand');
    term.writeln("Try 'chown --help' for more information.");
    return 1;
  }

  const ownerSpec = args[0];
  const paths = args.slice(1);
  const recursive = flags.R || flags.recursive;
  const verbose = flags.v || flags.verbose;

  // Parsear "user:group", ":group", "user:", "user"
  let newOwner = null;
  let newGroup = null;
  if (ownerSpec.includes(':')) {
    const parts = ownerSpec.split(':');
    newOwner = parts[0] || null;
    newGroup = parts[1] || null;
  } else {
    newOwner = ownerSpec;
  }

  // Solo root puede cambiar el owner a otro usuario
  if (!shell.isRoot && newOwner && newOwner !== shell.user) {
    term.writeln(`chown: changing ownership of '${paths[0]}': Operation not permitted`);
    return 1;
  }

  let exit = 0;

  function applyTo(p) {
    const r = fs.chown(p, newOwner, newGroup);
    if (!r.ok) {
      term.writeln(`chown: changing ownership of '${p}': ${r.error}`);
      return false;
    }
    if (verbose) {
      const stat = fs.stat(p);
      term.writeln(`changed ownership of '${p}' to ${stat.owner}:${stat.group}`);
    }
    return true;
  }

  for (const arg of paths) {
    const path = fs.resolvePath(arg, shell.cwd);
    if (!fs.exists(path)) {
      term.writeln(`chown: cannot access '${arg}': No such file or directory`);
      exit = 1;
      continue;
    }

    if (recursive) {
      let aborted = false;
      walkRecursive(fs, path, (p) => {
        if (aborted) return;
        if (!applyTo(p)) aborted = true;
      });
      if (aborted) exit = 1;
    } else {
      if (!applyTo(path)) exit = 1;
    }
  }
  return exit;
}
