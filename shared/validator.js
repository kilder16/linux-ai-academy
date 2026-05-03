/* ==========================================================================
   KOLH Academy - Motor de validacion de ejercicios
   ==========================================================================
   Compara el estado actual contra un estado esperado, segun el tipo de
   validacion declarado en el JSON del ejercicio.

   Tipos soportados (segun PROMPT_MAESTRO seccion 6):
     - estado-fs         compara estado del filesystem virtual y/o shell
     - comando-ejecutado verifica que cierto(s) comando(s) se hayan ejecutado
     - output-contiene   verifica que el output contenga texto(s)
     - quiz              verifica respuestas a preguntas multiple choice
     - manual            siempre OK (el usuario marca como completado)

   API:
     validate(exercise, context) -> { ok: bool, errors: string[], message?: string }

   El contexto debe incluir lo que sea relevante:
     { fs, shell, lastOutput, executedCommands, quizAnswers }

   Mensajes de error son ESPECIFICOS, no genericos:
     "esperaba que /etc/myapp.conf tuviera permisos rw-r----- pero tiene rw-r--r--"
   ========================================================================== */

export function validate(exercise, context = {}) {
  const v = exercise.validacion || exercise.validation || {};
  const tipo = v.tipo || v.type;
  const esperado = v.esperado || v.expected;

  if (!tipo) {
    return { ok: false, errors: ['ejercicio sin definicion de validacion'] };
  }

  switch (tipo) {
    case 'estado-fs':       return validateFsState(esperado, context);
    case 'comando-ejecutado': return validateCommandRun(esperado, context);
    case 'output-contiene': return validateOutputContains(esperado, context);
    case 'quiz':            return validateQuiz(esperado, context);
    case 'manual':          return { ok: true, errors: [], message: 'Marcado como completado.' };
    default:
      return { ok: false, errors: [`tipo de validacion desconocido: ${tipo}`] };
  }
}

/* ----- estado-fs ---------------------------------------------------------- */
// Las claves esperadas pueden ser:
//   shellState.cwd          comparado con shell.cwd
//   shellState.user         comparado con shell.user
//   shellState.isRoot       comparado con shell.isRoot
//   fs.exists:/path         valor true/false
//   fs.perms:/path          valor 'rw-r--r--'
//   fs.owner:/path          valor 'kolh'
//   fs.group:/path          valor 'kolh'
//   fs.type:/path           valor 'file' | 'dir' | 'symlink'
//   fs.content:/path        string exacto, o {contains: 'texto'}, o {regex: '...'}
function validateFsState(expected, context) {
  const errors = [];
  const { fs, shell } = context;
  if (!expected || typeof expected !== 'object') {
    return { ok: false, errors: ['validacion estado-fs sin esperado'] };
  }

  for (const [key, value] of Object.entries(expected)) {
    if (key === 'shellState.cwd') {
      if (!shell) errors.push('contexto sin shell para comparar cwd');
      else if (shell.cwd !== value) errors.push(`cwd esperado '${value}' pero es '${shell.cwd}'`);
    } else if (key === 'shellState.user') {
      if (shell.user !== value) errors.push(`user esperado '${value}' pero es '${shell.user}'`);
    } else if (key === 'shellState.isRoot') {
      if (Boolean(shell.isRoot) !== Boolean(value)) errors.push(`isRoot esperado ${value} pero es ${Boolean(shell.isRoot)}`);
    } else if (key.startsWith('fs.exists:')) {
      const path = key.slice('fs.exists:'.length);
      const actual = fs.exists(path);
      if (Boolean(actual) !== Boolean(value)) {
        errors.push(`${path} se esperaba que ${value ? 'existiera' : 'NO existiera'}, pero ${actual ? 'existe' : 'no existe'}`);
      }
    } else if (key.startsWith('fs.perms:')) {
      const path = key.slice('fs.perms:'.length);
      const stat = fs.stat(path);
      if (!stat) errors.push(`${path} no existe (se esperaba perms '${value}')`);
      else if (stat.perms !== value) errors.push(`${path} se esperaba perms '${value}' pero tiene '${stat.perms}'`);
    } else if (key.startsWith('fs.owner:')) {
      const path = key.slice('fs.owner:'.length);
      const stat = fs.stat(path);
      if (!stat) errors.push(`${path} no existe (se esperaba owner '${value}')`);
      else if (stat.owner !== value) errors.push(`${path} se esperaba owner '${value}' pero es '${stat.owner}'`);
    } else if (key.startsWith('fs.group:')) {
      const path = key.slice('fs.group:'.length);
      const stat = fs.stat(path);
      if (!stat) errors.push(`${path} no existe (se esperaba group '${value}')`);
      else if (stat.group !== value) errors.push(`${path} se esperaba group '${value}' pero es '${stat.group}'`);
    } else if (key.startsWith('fs.type:')) {
      const path = key.slice('fs.type:'.length);
      const stat = fs.stat(path);
      if (!stat) errors.push(`${path} no existe (se esperaba tipo '${value}')`);
      else if (stat.type !== value) errors.push(`${path} se esperaba tipo '${value}' pero es '${stat.type}'`);
    } else if (key.startsWith('fs.content:')) {
      const path = key.slice('fs.content:'.length);
      const content = fs.read(path);
      if (content == null) errors.push(`${path} no es un archivo legible`);
      else if (typeof value === 'string') {
        if (content !== value) errors.push(`${path} contenido no coincide con el esperado`);
      } else if (value && typeof value === 'object') {
        if (value.contains && !content.includes(value.contains)) {
          errors.push(`${path} no contiene el texto esperado: '${value.contains}'`);
        }
        if (value.regex) {
          const re = new RegExp(value.regex);
          if (!re.test(content)) errors.push(`${path} no coincide con el patron: ${value.regex}`);
        }
        if (value.notContains && content.includes(value.notContains)) {
          errors.push(`${path} contiene texto que NO deberia: '${value.notContains}'`);
        }
      }
    } else {
      errors.push(`clave de validacion desconocida: ${key}`);
    }
  }

  return { ok: errors.length === 0, errors };
}

/* ----- comando-ejecutado -------------------------------------------------- */
// expected puede ser un string ('chmod') o un array (['chmod', 'chown'])
// Verifica que cada comando aparezca en context.executedCommands (lista de lineas).
function validateCommandRun(expected, context) {
  const errors = [];
  const list = Array.isArray(expected) ? expected : [expected];
  const executed = context.executedCommands || [];

  for (const needle of list) {
    const found = executed.some(cmd => cmd === needle || cmd.startsWith(needle + ' '));
    if (!found) errors.push(`no se ejecuto el comando esperado: '${needle}'`);
  }
  return { ok: errors.length === 0, errors };
}

/* ----- output-contiene ---------------------------------------------------- */
function validateOutputContains(expected, context) {
  const errors = [];
  const list = Array.isArray(expected) ? expected : [expected];
  const out = context.lastOutput || '';

  for (const text of list) {
    if (!out.includes(text)) errors.push(`el output no contiene '${text}'`);
  }
  return { ok: errors.length === 0, errors };
}

/* ----- quiz --------------------------------------------------------------- */
// expected: { 'q1': 'B', 'q2': true, ... }
// context.quizAnswers: { 'q1': 'B', ... }
function validateQuiz(expected, context) {
  const errors = [];
  const answers = context.quizAnswers || {};
  for (const [qid, expectedAns] of Object.entries(expected || {})) {
    const actual = answers[qid];
    if (actual === undefined) errors.push(`pregunta ${qid}: sin respuesta`);
    else if (actual !== expectedAns) errors.push(`pregunta ${qid}: respuesta incorrecta`);
  }
  return { ok: errors.length === 0, errors };
}
