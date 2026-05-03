/* history - Muestra el historial del shell
   Flags: -c (limpiar historia) */
export function history(args, flags, shell, fs, term) {
  if (flags.c) {
    shell.history.length = 0;
    return 0;
  }
  const h = shell.history;
  for (let i = 0; i < h.length; i++) {
    term.writeln(`${String(i + 1).padStart(5)}  ${h[i]}`);
  }
  return 0;
}
