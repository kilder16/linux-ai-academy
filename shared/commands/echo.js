/* echo - Print arguments
   Flags: -n (sin newline final), -e (interpretar escapes \n \t \r \\)
   Procesa flags solo en posicion inicial (como bash). */
export function echo(args, flags, shell, fs, term, opts) {
  const argv = opts.rawArgv;
  let suppressNewline = false;
  let interpretEscapes = false;
  let startIdx = 0;

  // Bash: flags solo se procesan al inicio, hasta el primer no-flag
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-n') { suppressNewline = true; startIdx = i + 1; continue; }
    if (a === '-e') { interpretEscapes = true; startIdx = i + 1; continue; }
    if (a === '-E') { interpretEscapes = false; startIdx = i + 1; continue; }
    if (/^-[neE]+$/.test(a)) {
      if (a.includes('n')) suppressNewline = true;
      if (a.includes('e')) interpretEscapes = true;
      if (a.includes('E')) interpretEscapes = false;
      startIdx = i + 1;
      continue;
    }
    break;
  }

  let out = argv.slice(startIdx).join(' ');
  if (interpretEscapes) {
    out = out
      .replace(/\\\\/g, '\x00')
      .replace(/\\n/g, '\n')
      .replace(/\\t/g, '\t')
      .replace(/\\r/g, '\r')
      .replace(/\\b/g, '\b')
      .replace(/\x00/g, '\\');
  }

  if (suppressNewline) term.write(out);
  else term.writeln(out);
  return 0;
}
