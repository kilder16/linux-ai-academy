/* ==========================================================================
   Registry de comandos - importa cada comando real y registra todo en una shell
   ========================================================================== */

import { pwd } from './pwd.js';
import { ls } from './ls.js';
import { cd } from './cd.js';
import { mkdir } from './mkdir.js';
import { rmdir } from './rmdir.js';
import { rm } from './rm.js';
import { cp } from './cp.js';
import { mv } from './mv.js';
import { touch } from './touch.js';
import { cat } from './cat.js';
import { echo } from './echo.js';
import { clear } from './clear.js';
import { whoami } from './whoami.js';
import { chmod } from './chmod.js';
import { chown } from './chown.js';
// Anadidos en Fase 2
import { head } from './head.js';
import { tail } from './tail.js';
import { wc } from './wc.js';
import { grep } from './grep.js';
import { find } from './find.js';
import { history } from './history.js';
import { id } from './id.js';
import { groups } from './groups.js';
import { which } from './which.js';
import { stubs, STUB_NAMES } from './stubs.js';

export const REAL_COMMANDS = {
  pwd, ls, cd, mkdir, rmdir, rm, cp, mv, touch, cat, echo, clear, whoami, chmod, chown,
  head, tail, wc, grep, find, history, id, groups, which
};

export const REAL_NAMES = Object.keys(REAL_COMMANDS);

// Registra los 15 comandos reales + todos los stubs en una shell.
// Llama a esto despues de createTerminal y antes (o despues) de start().
export function registerAllCommands(shell) {
  for (const [name, fn] of Object.entries(REAL_COMMANDS)) {
    shell.register(name, fn);
  }
  for (const [name, fn] of Object.entries(stubs)) {
    // Si por alguna razon ya existe como real, no sobrescribir
    if (!REAL_COMMANDS[name]) shell.register(name, fn);
  }
}

// Solo los reales (util si quieres deshabilitar stubs)
export function registerRealCommands(shell) {
  for (const [name, fn] of Object.entries(REAL_COMMANDS)) {
    shell.register(name, fn);
  }
}

export { stubs, STUB_NAMES };
