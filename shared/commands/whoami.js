/* whoami - Print effective user name */
export function whoami(args, flags, shell, fs, term) {
  term.writeln(shell.isRoot ? 'root' : shell.user);
  return 0;
}
