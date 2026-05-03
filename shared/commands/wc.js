/* wc - Cuenta lineas, palabras y caracteres
   Flags: -l (solo lineas), -w (solo palabras), -c (solo bytes), -m (chars) */
export function wc(args, flags, shell, fs, term) {
  if (!args.length) return 0;

  const showLines = flags.l;
  const showWords = flags.w;
  const showBytes = flags.c;
  const showChars = flags.m;
  const showAll = !showLines && !showWords && !showBytes && !showChars;

  let totalLines = 0, totalWords = 0, totalBytes = 0;
  let exit = 0;

  for (const arg of args) {
    const path = fs.resolvePath(arg, shell.cwd);
    if (!fs.exists(path)) {
      term.writeln(`wc: ${arg}: No such file or directory`);
      exit = 1;
      continue;
    }
    const stat = fs.stat(path);
    if (stat.type === 'dir') {
      term.writeln(`wc: ${arg}: Is a directory`);
      exit = 1;
      continue;
    }
    const content = fs.read(path) || '';
    const linesArr = content.split('\n');
    const lines = linesArr.length - (content.endsWith('\n') ? 1 : 0);
    const words = content.split(/\s+/).filter(Boolean).length;
    const bytes = content.length;

    let parts = [];
    if (showAll || showLines) parts.push(String(lines).padStart(7));
    if (showAll || showWords) parts.push(String(words).padStart(7));
    if (showAll || showBytes || showChars) parts.push(String(bytes).padStart(7));
    parts.push(arg);
    term.writeln(parts.join(' '));

    totalLines += lines; totalWords += words; totalBytes += bytes;
  }

  if (args.length > 1) {
    let parts = [];
    if (showAll || showLines) parts.push(String(totalLines).padStart(7));
    if (showAll || showWords) parts.push(String(totalWords).padStart(7));
    if (showAll || showBytes || showChars) parts.push(String(totalBytes).padStart(7));
    parts.push('total');
    term.writeln(parts.join(' '));
  }
  return exit;
}
