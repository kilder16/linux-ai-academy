/* clear - Clear the terminal screen */
export function clear(args, flags, shell, fs, term) {
  term.clear();
  return 0;
}
