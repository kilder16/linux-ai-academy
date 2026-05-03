/* pwd - Print Working Directory */
export function pwd(args, flags, shell, fs, term) {
  term.writeln(shell.cwd);
  return 0;
}
