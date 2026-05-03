/* ==========================================================================
   KOLH Academy - Wrapper de terminal sobre xterm.js
   ==========================================================================
   - Asume que xterm.js esta cargado como script global desde CDN.
     (window.Terminal disponible).
   - Usa el VirtualFS de filesystem.js como backend.
   - Mantiene el estado del shell (cwd, user, env, history).
   - Parsea comandos basicos y los despacha contra un registry pluggable.

   En Fase 1b el registry esta vacio: cualquier comando devuelve
   "command not found". En Fase 1c se registraran comandos reales via
   shell.register(name, fn).

   API publica:
     createTerminal({ container, fs, hostname?, user?, options? }) -> KolhShell
     shell.start()
     shell.register(name, fn)
     shell.unregister(name)
     shell.exec(line)              -> ejecuta una linea programaticamente
     shell.snapshot()              -> snapshot del shellState
     shell.restoreShell(snap)
   ========================================================================== */

/* ----- Codigos de color ANSI ---------------------------------------------- */
export const ANSI = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  black: '\x1b[30m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  brightGreen: '\x1b[92m',
  brightRed: '\x1b[91m',
  brightYellow: '\x1b[93m',
  brightBlue: '\x1b[94m'
};

/* ----- Tokenizador minimo ------------------------------------------------- */
// Maneja comillas simples, dobles y separacion por espacios.
// No implementa pipes ni redirecciones todavia (eso vendra en 1c o despues).
export function tokenize(line) {
  const tokens = [];
  let cur = '';
  let inQuote = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQuote) {
      if (c === inQuote) { inQuote = null; continue; }
      cur += c;
    } else if (c === '"' || c === "'") {
      inQuote = c;
    } else if (c === ' ' || c === '\t') {
      if (cur) { tokens.push(cur); cur = ''; }
    } else if (c === '\\' && i + 1 < line.length) {
      cur += line[++i];
    } else {
      cur += c;
    }
  }
  if (cur) tokens.push(cur);
  return tokens;
}

/* ----- Extraccion de flags y args ---------------------------------------- */
// Dado un argv (sin el nombre del comando), separa flags y args posicionales.
// flags soporta: -l, -la (combinables), --recursive, --color=auto
export function parseArgv(argv) {
  const flags = {};
  const args = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') {
      // Resto son args posicionales
      args.push(...argv.slice(i + 1));
      break;
    }
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      if (eq > 2) {
        flags[a.slice(2, eq)] = a.slice(eq + 1);
      } else {
        flags[a.slice(2)] = true;
      }
    } else if (a.startsWith('-') && a.length > 1) {
      // Cada caracter es una flag: -la -> {l: true, a: true}
      for (const ch of a.slice(1)) flags[ch] = true;
    } else {
      args.push(a);
    }
  }
  return { args, flags };
}

/* ==========================================================================
   Clase principal KolhShell
   ========================================================================== */
export class KolhShell {
  constructor({ container, fs, hostname = 'rocky-vm', user = 'kolh', options = {} }) {
    if (!window.Terminal) {
      throw new Error('xterm.js no cargado. Incluye el script desde CDN antes de inicializar.');
    }
    if (!container) throw new Error('container requerido');
    if (!fs) throw new Error('fs requerido');

    this.container = container;
    this.fs = fs;
    this.commands = new Map();

    this.shellState = {
      cwd: '/home/' + user,
      user,
      hostname,
      env: {
        HOME: '/home/' + user,
        USER: user,
        PATH: '/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin',
        SHELL: '/bin/bash',
        LANG: 'en_US.UTF-8',
        TERM: 'xterm-256color',
        PWD: '/home/' + user
      },
      history: [],
      historyIndex: -1,    // -1 = no navegando; 0..N-1 = posicion
      exitCode: 0,
      isRoot: false
    };

    // Buffer de input (linea actual que el usuario esta escribiendo)
    this.inputBuffer = '';
    this.cursorPos = 0;     // posicion dentro de inputBuffer
    this.scratchInput = ''; // backup cuando navegamos historial

    // Configuracion de xterm.js
    this.term = new window.Terminal({
      cursorBlink: true,
      fontSize: options.fontSize || 14,
      fontFamily: options.fontFamily || 'Consolas, "Courier New", monospace',
      theme: {
        background: '#000000',
        foreground: '#00ff41',
        cursor: '#00ff41',
        cursorAccent: '#000000',
        selectionBackground: '#00ff4144',
        black: '#000000',
        red: '#ff5555',
        green: '#00ff41',
        yellow: '#f1fa8c',
        blue: '#6272a4',
        magenta: '#bc8cff',
        cyan: '#8be9fd',
        white: '#c9d1d9',
        brightBlack: '#44475a',
        brightRed: '#ff6e6e',
        brightGreen: '#69ff94',
        brightYellow: '#ffffa5',
        brightBlue: '#d6acff',
        brightMagenta: '#ff92df',
        brightCyan: '#a4ffff',
        brightWhite: '#ffffff'
      },
      rows: options.rows || 24,
      cols: options.cols || 100,
      convertEol: true,
      scrollback: 1000
    });

    this._dataDisposable = null;
  }

  /* ----- API publica ----------------------------------------------------- */
  start() {
    this.term.open(this.container);
    this._printBanner();
    this._writePrompt();
    this._dataDisposable = this.term.onData(data => this._handleData(data));
  }

  destroy() {
    if (this._dataDisposable) this._dataDisposable.dispose();
    this.term.dispose();
  }

  register(name, fn) {
    this.commands.set(name, fn);
  }

  unregister(name) {
    this.commands.delete(name);
  }

  // Ejecuta una linea programaticamente (util para tests y contenido de lecciones).
  // Limpia la linea visible actual (que tendria el prompt + cualquier input parcial)
  // antes de imprimir el comando ejecutado.
  exec(line) {
    this.term.write('\r\x1b[K');
    this.inputBuffer = '';
    this.cursorPos = 0;
    this.shellState.historyIndex = -1;
    this.scratchInput = '';
    this._executeLine(line, /*echo*/ true);
  }

  snapshot() {
    return JSON.parse(JSON.stringify(this.shellState));
  }

  restoreShell(snap) {
    this.shellState = JSON.parse(JSON.stringify(snap));
  }

  // Permite a comandos externos imprimir directamente
  termAPI() {
    return {
      write: s => this.term.write(s),
      writeln: s => this.term.writeln(s),
      error: s => this.term.writeln(`${ANSI.brightRed}${s}${ANSI.reset}`),
      warn: s => this.term.writeln(`${ANSI.brightYellow}${s}${ANSI.reset}`),
      success: s => this.term.writeln(`${ANSI.brightGreen}${s}${ANSI.reset}`),
      info: s => this.term.writeln(`${ANSI.cyan}${s}${ANSI.reset}`),
      clear: () => this.term.clear(),
      ansi: ANSI
    };
  }

  /* ----- Banner y prompt ------------------------------------------------- */
  _printBanner() {
    const release = this.fs.read('/etc/redhat-release');
    if (release) {
      this.term.writeln(`${ANSI.brightGreen}${release.trim()}${ANSI.reset}`);
    }
    this.term.writeln(`${ANSI.dim}Terminal simulada - KOLH Academy. Escribe 'help' (cuando exista) para ayuda.${ANSI.reset}`);
    this.term.writeln('');
  }

  _formatPrompt() {
    const isRoot = this.shellState.isRoot;
    const u = isRoot ? 'root' : this.shellState.user;
    const cwd = this._displayCwd();
    const sym = isRoot ? '#' : '$';
    const color = isRoot ? ANSI.brightRed : ANSI.brightGreen;
    return `${color}[${u}@${this.shellState.hostname} ${cwd}]${sym}${ANSI.reset} `;
  }

  _displayCwd() {
    const { cwd, env } = this.shellState;
    if (cwd === env.HOME) return '~';
    if (cwd.startsWith(env.HOME + '/')) return '~' + cwd.slice(env.HOME.length);
    if (cwd === '/') return '/';
    const parts = cwd.split('/').filter(Boolean);
    return parts[parts.length - 1] || '/';
  }

  _writePrompt() {
    this.term.write(this._formatPrompt());
    this.inputBuffer = '';
    this.cursorPos = 0;
  }

  /* ----- Input handling -------------------------------------------------- */
  _handleData(data) {
    let i = 0;
    while (i < data.length) {
      const ch = data[i];
      const code = ch.charCodeAt(0);

      // Enter (CR o LF)
      if (ch === '\r' || ch === '\n') {
        this.term.write('\r\n');
        const line = this.inputBuffer;
        this._executeLine(line, false);
        i++;
        continue;
      }

      // Backspace (DEL = 0x7f en xterm; algunos navegadores envian 0x08)
      if (ch === '\x7f' || ch === '\b') {
        this._handleBackspace();
        i++;
        continue;
      }

      // Ctrl+C
      if (ch === '\x03') {
        this.term.write(`${ANSI.dim}^C${ANSI.reset}\r\n`);
        this.shellState.exitCode = 130;
        this._writePrompt();
        i++;
        continue;
      }

      // Ctrl+L (clear)
      if (ch === '\x0c') {
        this.term.clear();
        this._writePrompt();
        if (this.inputBuffer) this.term.write(this.inputBuffer);
        i++;
        continue;
      }

      // Ctrl+U (borrar linea entera hacia la izquierda)
      if (ch === '\x15') {
        this.inputBuffer = this.inputBuffer.slice(this.cursorPos);
        this.cursorPos = 0;
        this._redrawLine();
        i++;
        continue;
      }

      // Ctrl+A / Ctrl+E (inicio/fin de linea)
      if (ch === '\x01') { // Ctrl+A
        this.cursorPos = 0;
        this._redrawLine();
        i++;
        continue;
      }
      if (ch === '\x05') { // Ctrl+E
        this.cursorPos = this.inputBuffer.length;
        this._redrawLine();
        i++;
        continue;
      }

      // Tab (placeholder; no completion implementada)
      if (ch === '\t') {
        // Por ahora silencioso; en una version futura: autocompletado
        i++;
        continue;
      }

      // Secuencias de escape (flechas, etc.)
      if (ch === '\x1b' && data[i + 1] === '[') {
        const seq = data[i + 2];
        if (seq === 'A') { this._historyPrev(); i += 3; continue; }
        if (seq === 'B') { this._historyNext(); i += 3; continue; }
        if (seq === 'C') { this._cursorRight(); i += 3; continue; }
        if (seq === 'D') { this._cursorLeft(); i += 3; continue; }
        if (seq === '3' && data[i + 3] === '~') { // Delete
          this._handleDelete();
          i += 4;
          continue;
        }
        // Secuencia desconocida: descartar 3 chars
        i += 3;
        continue;
      }

      // Caracter imprimible (ASCII 32-126 + UTF-8 multibyte)
      if (code >= 32 && code !== 127) {
        this._insertChar(ch);
      }
      i++;
    }
  }

  _insertChar(ch) {
    const before = this.inputBuffer.slice(0, this.cursorPos);
    const after = this.inputBuffer.slice(this.cursorPos);
    this.inputBuffer = before + ch + after;
    this.cursorPos++;
    if (after.length === 0) {
      // Caso comun: append al final, escribir directo
      this.term.write(ch);
    } else {
      this._redrawLine();
    }
  }

  _handleBackspace() {
    if (this.cursorPos === 0) return;
    const before = this.inputBuffer.slice(0, this.cursorPos - 1);
    const after = this.inputBuffer.slice(this.cursorPos);
    this.inputBuffer = before + after;
    this.cursorPos--;
    if (after.length === 0) {
      // Append al final: secuencia barata
      this.term.write('\b \b');
    } else {
      this._redrawLine();
    }
  }

  _handleDelete() {
    if (this.cursorPos >= this.inputBuffer.length) return;
    this.inputBuffer = this.inputBuffer.slice(0, this.cursorPos) + this.inputBuffer.slice(this.cursorPos + 1);
    this._redrawLine();
  }

  _cursorLeft() {
    if (this.cursorPos > 0) {
      this.cursorPos--;
      this.term.write('\x1b[D');
    }
  }

  _cursorRight() {
    if (this.cursorPos < this.inputBuffer.length) {
      this.cursorPos++;
      this.term.write('\x1b[C');
    }
  }

  // Redibuja la linea actual completa (para inserciones/borrados a media linea)
  _redrawLine() {
    // Volver al inicio de la linea, limpiar a la derecha, reescribir prompt + input
    this.term.write('\r\x1b[K' + this._formatPrompt() + this.inputBuffer);
    // Mover cursor hacia atras si no estamos al final
    const back = this.inputBuffer.length - this.cursorPos;
    if (back > 0) this.term.write(`\x1b[${back}D`);
  }

  /* ----- Historia -------------------------------------------------------- */
  _historyPrev() {
    const h = this.shellState.history;
    if (!h.length) return;
    if (this.shellState.historyIndex === -1) {
      this.scratchInput = this.inputBuffer;
      this.shellState.historyIndex = h.length - 1;
    } else if (this.shellState.historyIndex > 0) {
      this.shellState.historyIndex--;
    }
    this.inputBuffer = h[this.shellState.historyIndex];
    this.cursorPos = this.inputBuffer.length;
    this._redrawLine();
  }

  _historyNext() {
    const h = this.shellState.history;
    if (this.shellState.historyIndex === -1) return;
    if (this.shellState.historyIndex < h.length - 1) {
      this.shellState.historyIndex++;
      this.inputBuffer = h[this.shellState.historyIndex];
    } else {
      this.shellState.historyIndex = -1;
      this.inputBuffer = this.scratchInput;
      this.scratchInput = '';
    }
    this.cursorPos = this.inputBuffer.length;
    this._redrawLine();
  }

  /* ----- Ejecucion ------------------------------------------------------- */
  _executeLine(line, echoLine) {
    line = line.trim();

    if (echoLine) {
      this.term.writeln(`${this._formatPrompt()}${line}`);
    }

    // Push a historia (no duplicados consecutivos, no vacias)
    if (line) {
      const h = this.shellState.history;
      if (h.length === 0 || h[h.length - 1] !== line) h.push(line);
      this.shellState.historyIndex = -1;
      this.scratchInput = '';
    }

    if (!line) {
      this._writePrompt();
      return;
    }

    // Comentarios bash
    if (line.startsWith('#')) {
      this._writePrompt();
      return;
    }

    // Tokenizar
    const tokens = tokenize(line);
    if (!tokens.length) {
      this._writePrompt();
      return;
    }

    const cmdName = tokens[0];
    const argv = tokens.slice(1);
    const { args, flags } = parseArgv(argv);

    // Lookup en registry
    const fn = this.commands.get(cmdName);
    if (!fn) {
      this.term.writeln(`${ANSI.brightRed}-bash: ${cmdName}: command not found${ANSI.reset}`);
      this.shellState.exitCode = 127;
      this._writePrompt();
      return;
    }

    // Ejecutar
    try {
      const exit = fn(args, flags, this.shellState, this.fs, this.termAPI(), { rawArgv: argv, rawLine: line });
      this.shellState.exitCode = typeof exit === 'number' ? exit : 0;
    } catch (e) {
      this.term.writeln(`${ANSI.brightRed}internal error in '${cmdName}': ${e.message}${ANSI.reset}`);
      this.shellState.exitCode = 1;
    }
    this._writePrompt();
  }
}

/* ----- Factory exportado --------------------------------------------------- */
export function createTerminal(opts) {
  return new KolhShell(opts);
}
