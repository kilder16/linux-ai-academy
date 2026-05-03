/* ==========================================================================
   level-page.js - Controlador SPA reutilizable para niveles 2/3/4
   ==========================================================================
   Encapsula la logica del nivel 1 parametrizada por numero de nivel.
   Usa el HTML shell estandar (definido en cada nivelN.html) y los modulos
   shared/* para FS, terminal, comandos, progreso, validacion, contenido.

   Uso desde nivelN.html:

     <script type="module">
       import { initLevelPage } from '../shared/level-page.js';
       initLevelPage({ levelNum: 2 });
     </script>

   Requiere en el DOM:
     #modules-tree, #lesson-area, #level-progress-bar, #level-progress-label,
     #level-stats, #reset-progress
   ========================================================================== */

import { createFilesystem } from './filesystem.js';
import { createTerminal } from './terminal.js';
import { registerAllCommands } from './commands/index.js';
import * as Progress from './progress.js';
import { validate } from './validator.js';
import { loadCurrentLevelLessons, loadCurrentLevelScenario } from './content-loader.js';

export async function initLevelPage(opts = {}) {
  const levelNum = opts.levelNum;
  if (!Number.isInteger(levelNum)) throw new Error('levelNum requerido');

  const state = {
    levelNum,
    lessons: null,
    flatLessons: [],
    currentModuleId: null,
    currentLessonId: null,
    currentExerciseIdx: 0,
    currentExerciseSolved: false,
    fs: null,
    shell: null,
    initialFsSnapshot: null,
    outputBuffer: '',
    cmdsBeforeExercise: 0,
    lessonStartTime: 0
  };

  // Cargar contenido del nivel
  state.lessons = await loadCurrentLevelLessons();
  buildFlatLessons(state);

  // FS y snapshot inicial
  state.fs = createFilesystem();
  state.initialFsSnapshot = state.fs.snapshot();

  // Render inicial
  renderSidebar(state);
  const startId = pickStartingLessonId(state);
  openLesson(state, startId);
  updateHeaderStats(state);
  attachGlobalShortcuts(state);
  setupResetButton(state);
  setupExportImport(state);

  // Globals para debugging
  window.kolhState = state;
  window.kolhProgress = Progress;
}

/* ===== Lessons utilities ===== */
function buildFlatLessons(state) {
  state.flatLessons = [];
  for (const mod of state.lessons.modulos) {
    for (const lesson of mod.lecciones) {
      state.flatLessons.push({ moduleId: mod.id, lessonId: lesson.id, lesson, module: mod });
    }
  }
}

function pickStartingLessonId(state) {
  for (const item of state.flatLessons) {
    if (!isLessonCompleted(state, item.moduleId, item.lessonId)) return item.lessonId;
  }
  return state.flatLessons[0].lessonId;
}

function isLessonCompleted(state, moduleId, lessonId) {
  const p = Progress.getProgress();
  const mod = p.levels[state.levelNum] && p.levels[state.levelNum].modules[moduleId];
  if (!mod || !mod.lessons) return false;
  return Boolean(mod.lessons[lessonId] && mod.lessons[lessonId].completed);
}

function isLessonLocked(state, moduleId, lessonId) {
  const mod = state.lessons.modulos.find(m => m.id === moduleId);
  const idx = mod.lecciones.findIndex(l => l.id === lessonId);
  if (idx <= 0) return false;
  const prev = mod.lecciones[idx - 1];
  return !isLessonCompleted(state, moduleId, prev.id);
}

/* ===== Sidebar ===== */
function renderSidebar(state) {
  const tree = document.getElementById('modules-tree');
  if (!tree) return;
  tree.innerHTML = '';
  for (const mod of state.lessons.modulos) {
    const completedCount = mod.lecciones.filter(l => isLessonCompleted(state, mod.id, l.id)).length;
    const total = mod.lecciones.length;

    const modEl = document.createElement('div');
    modEl.className = 'sidebar-module';
    modEl.innerHTML = `
      <div class="sidebar-module__title">
        <span>${mod.id} ${escapeHtml(mod.titulo)}</span>
        <span class="badge-pct">${completedCount}/${total}</span>
      </div>
    `;
    for (const lesson of mod.lecciones) {
      const isCompleted = isLessonCompleted(state, mod.id, lesson.id);
      const isLocked = isLessonLocked(state, mod.id, lesson.id);
      const isCurrent = lesson.id === state.currentLessonId;
      const lessonEl = document.createElement('div');
      lessonEl.className = 'sidebar-lesson';
      if (isCompleted) lessonEl.classList.add('is-completed');
      if (isCurrent) lessonEl.classList.add('is-current');
      if (isLocked) lessonEl.classList.add('is-locked');
      lessonEl.innerHTML = `
        <span>${escapeHtml(lesson.titulo)}</span>
        <span class="sidebar-lesson__type">${lesson.tipo.toUpperCase().slice(0, 4)}</span>
      `;
      if (!isLocked) lessonEl.addEventListener('click', () => openLesson(state, lesson.id));
      modEl.appendChild(lessonEl);
    }
    tree.appendChild(modEl);
  }
  updateLevelProgress(state);
}

function updateLevelProgress(state) {
  const pct = Progress.getLevelProgress(state.levelNum);
  const bar = document.getElementById('level-progress-bar');
  const label = document.getElementById('level-progress-label');
  if (bar) bar.style.width = pct + '%';
  if (label) label.textContent = pct + '% completado';
}

function updateHeaderStats(state) {
  const stats = Progress.getStats();
  const lvl = stats.levels.find(l => l.level === state.levelNum);
  const el = document.getElementById('level-stats');
  if (el) {
    el.textContent = `${stats.totalTime}s invertidos - ${stats.achievements} logros - ${lvl ? lvl.progress : 0}% del nivel`;
  }
}

/* ===== Open lesson ===== */
function openLesson(state, lessonId) {
  const item = state.flatLessons.find(i => i.lessonId === lessonId);
  if (!item) return;
  if (isLessonLocked(state, item.moduleId, item.lessonId)) return;

  state.currentModuleId = item.moduleId;
  state.currentLessonId = lessonId;
  state.currentExerciseIdx = 0;
  state.currentExerciseSolved = false;
  state.lessonStartTime = Date.now();

  Progress.markLessonStarted(state.levelNum, item.moduleId, lessonId);
  renderSidebar(state);
  renderLesson(state, item.lesson);
}

/* ===== Render lesson ===== */
function renderLesson(state, lesson) {
  const area = document.getElementById('lesson-area');
  if (!area) return;
  area.innerHTML = '';

  const header = document.createElement('div');
  header.className = 'lesson-header';
  header.innerHTML = `
    <div class="lesson-meta">
      <span class="kolh-badge kolh-badge--accent">${lesson.tipo.toUpperCase()}</span>
      <span class="lesson-time">${lesson.duracionMin || 10} min</span>
      <span class="kolh-text-dim">- Leccion ${lesson.id}</span>
    </div>
    <h2>${escapeHtml(lesson.titulo)}</h2>
  `;
  area.appendChild(header);

  const body = document.createElement('div');
  body.id = 'lesson-body';
  area.appendChild(body);

  if (lesson.tipo === 'teoria') renderTeoria(body, lesson);
  else if (lesson.tipo === 'practica') renderPractica(state, body, lesson);
  else if (lesson.tipo === 'quiz') renderQuiz(body, lesson);
  else if (lesson.tipo === 'proyecto') renderProyecto(state, body, lesson);

  renderLessonNav(state, area, lesson);
}

function renderTeoria(area, lesson) {
  const c = lesson.contenido || {};
  if (c.introduccion) {
    const intro = document.createElement('div');
    intro.className = 'lesson-introduccion';
    intro.textContent = c.introduccion;
    area.appendChild(intro);
  }
  if (c.secciones) {
    for (const sec of c.secciones) {
      const s = document.createElement('div');
      s.className = 'lesson-section';
      s.innerHTML = `<h3>${escapeHtml(sec.titulo)}</h3><p>${escapeHtml(sec.texto)}</p>`;
      area.appendChild(s);
    }
  }
  if (c.comandos) renderComandos(area, c.comandos);
  if (c.advertencias && c.advertencias.length) renderAdvertencias(area, c.advertencias);
  if (c.puntosClave && c.puntosClave.length) renderPuntos(area, c.puntosClave);
}

function renderPractica(state, area, lesson) {
  const c = lesson.contenido || {};
  if (c.introduccion) {
    const intro = document.createElement('div');
    intro.className = 'lesson-introduccion';
    intro.textContent = c.introduccion;
    area.appendChild(intro);
  }
  if (c.secciones) {
    for (const sec of c.secciones) {
      const s = document.createElement('div');
      s.className = 'lesson-section';
      s.innerHTML = `<h3>${escapeHtml(sec.titulo)}</h3><p>${escapeHtml(sec.texto)}</p>`;
      area.appendChild(s);
    }
  }
  if (c.comandos) renderComandos(area, c.comandos);
  if (c.advertencias && c.advertencias.length) renderAdvertencias(area, c.advertencias);

  if (lesson.ejercicios && lesson.ejercicios.length) {
    const exArea = document.createElement('div');
    exArea.className = 'exercise-area';
    exArea.id = 'exercise-area';
    area.appendChild(exArea);
    renderExercise(state, exArea, lesson, lesson.ejercicios[0], 0);
  }
}

function renderQuiz(area, lesson) {
  const c = lesson.contenido || {};
  if (c.intro) {
    const intro = document.createElement('div');
    intro.className = 'lesson-introduccion';
    intro.textContent = c.intro;
    area.appendChild(intro);
  }
  const form = document.createElement('form');
  form.id = 'quiz-form';
  for (const q of c.preguntas) {
    const qEl = document.createElement('div');
    qEl.className = 'quiz-question';
    qEl.dataset.qid = q.id;
    qEl.dataset.respuesta = q.respuesta;
    qEl.innerHTML = `<div class="quiz-question__text">${escapeHtml(q.texto)}</div>`;
    for (const opt of q.opciones) {
      const optEl = document.createElement('label');
      optEl.className = 'quiz-option';
      optEl.innerHTML = `
        <input type="radio" name="${q.id}" value="${opt.id}" />
        <span class="quiz-option__text"><strong>${opt.id}.</strong> ${escapeHtml(opt.texto)}</span>
      `;
      qEl.appendChild(optEl);
    }
    const explain = document.createElement('div');
    explain.className = 'quiz-explanation';
    explain.textContent = q.explicacion || '';
    qEl.appendChild(explain);
    form.appendChild(qEl);
  }
  area.appendChild(form);
}

function renderProyecto(state, area, lesson) {
  const c = lesson.contenido || {};
  if (c.introduccion) {
    const intro = document.createElement('div');
    intro.className = 'lesson-introduccion';
    intro.textContent = c.introduccion;
    area.appendChild(intro);
  }
  if (c.objetivo) {
    const obj = document.createElement('div');
    obj.className = 'lesson-section';
    obj.innerHTML = `<h3>Objetivo</h3><p>${escapeHtml(c.objetivo)}</p>`;
    area.appendChild(obj);
  }
  if (c.rutaProyecto) {
    const link = document.createElement('div');
    link.innerHTML = `<a class="kolh-btn kolh-btn-primary" href="${c.rutaProyecto}README.md" target="_blank">Abrir README del proyecto</a>`;
    area.appendChild(link);
  }
  if (c.pasos) {
    const pasos = document.createElement('div');
    pasos.className = 'project-pasos';
    pasos.innerHTML = `<h4>Pasos</h4><ol>${c.pasos.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ol>`;
    area.appendChild(pasos);
  }
  if (c.checklistValidacion) {
    const checklist = document.createElement('div');
    checklist.className = 'project-checklist';
    checklist.innerHTML = `<h4>Checklist de validacion</h4><ul>${c.checklistValidacion.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul>`;
    area.appendChild(checklist);
  }
  if (lesson.ejercicios && lesson.ejercicios.length) {
    const exArea = document.createElement('div');
    exArea.className = 'exercise-area';
    exArea.id = 'exercise-area';
    area.appendChild(exArea);
    renderManualExercise(state, exArea, lesson, lesson.ejercicios[0]);
  }
}

function renderComandos(area, comandos) {
  const cont = document.createElement('div');
  cont.className = 'lesson-comandos';
  cont.innerHTML = `<div class="lesson-comandos__title">Comandos</div>`;
  const tbl = document.createElement('table');
  for (const c of comandos) {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${escapeHtml(c.cmd)}</td><td>${escapeHtml(c.desc)}</td>`;
    tbl.appendChild(tr);
  }
  cont.appendChild(tbl);
  area.appendChild(cont);
}
function renderPuntos(area, puntos) {
  const cont = document.createElement('div');
  cont.className = 'lesson-puntos';
  cont.innerHTML = `<div class="lesson-puntos__title">Puntos clave</div><ul>${puntos.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul>`;
  area.appendChild(cont);
}
function renderAdvertencias(area, advertencias) {
  const cont = document.createElement('div');
  cont.className = 'advertencia-list';
  cont.innerHTML = `<strong style="color: var(--yellow); font-family: var(--font-mono); font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">Atencion</strong><ul>${advertencias.map(a => `<li>${escapeHtml(a)}</li>`).join('')}</ul>`;
  area.appendChild(cont);
}

/* ===== Exercise rendering ===== */
function renderExercise(state, area, lesson, exercise, idx) {
  area.innerHTML = '';
  const total = lesson.ejercicios.length;
  state.currentExerciseIdx = idx;
  state.currentExerciseSolved = false;

  const isManual = exercise.validacion && exercise.validacion.tipo === 'manual';

  const header = document.createElement('div');
  header.className = 'exercise-header';
  header.innerHTML = `<h3>Ejercicio</h3><span class="exercise-counter">${idx + 1} / ${total}</span>`;
  area.appendChild(header);

  if (isManual) {
    const badge = document.createElement('div');
    badge.className = 'exercise-rocky-badge';
    badge.textContent = 'PARA TU ROCKY REAL';
    area.appendChild(badge);
  }

  const task = document.createElement('div');
  task.className = 'exercise-task';
  task.innerHTML = `
    <div class="exercise-task__title">Tarea</div>
    <div>${escapeHtml(exercise.tarea)}</div>
    ${exercise.tip ? `<div class="exercise-tip"><strong>Tip:</strong> ${escapeHtml(exercise.tip)}</div>` : ''}
  `;
  area.appendChild(task);

  if (isManual) {
    renderManualExercise(state, area, lesson, exercise);
    return;
  }

  const termWrapper = document.createElement('div');
  termWrapper.className = 'kolh-terminal-wrapper';
  termWrapper.innerHTML = `
    <div class="kolh-terminal-header">
      <span>kolh@rocky-vm - Terminal del ejercicio</span>
      <span id="ex-status">Listo</span>
    </div>
    <div id="terminal"></div>
  `;
  area.appendChild(termWrapper);

  const hint = document.createElement('div');
  hint.className = 'terminal-hint';
  hint.textContent = 'Atajo: Ctrl+Enter para verificar';
  area.appendChild(hint);

  const result = document.createElement('div');
  result.className = 'exercise-result';
  result.id = 'ex-result';
  area.appendChild(result);

  const btnRow = document.createElement('div');
  btnRow.className = 'lesson-nav';
  btnRow.style.borderTop = 'none';
  btnRow.style.paddingTop = '0';
  btnRow.innerHTML = `
    <button id="reset-exercise" class="kolh-btn kolh-btn-ghost">Resetear ejercicio</button>
    <button id="show-solution-btn" class="kolh-btn kolh-btn-ghost">Ver solucion</button>
    <span class="lesson-nav__spacer"></span>
    <button id="verify-btn" class="kolh-btn kolh-btn-primary">Verificar</button>
  `;
  area.appendChild(btnRow);

  if (exercise.solucion) {
    const sol = document.createElement('details');
    sol.className = 'exercise-solution';
    sol.id = 'solution-detail';
    sol.innerHTML = `<summary>Mostrar solucion</summary><pre>${escapeHtml(exercise.solucion)}</pre>`;
    area.appendChild(sol);
  }

  ensureTerminal(state);
  applyExerciseScenario(state, exercise);

  document.getElementById('verify-btn').onclick = () => verifyExercise(state, lesson, exercise);
  document.getElementById('reset-exercise').onclick = () => {
    applyExerciseScenario(state, exercise);
    clearResult(state);
  };
  document.getElementById('show-solution-btn').onclick = () => {
    const sol = document.getElementById('solution-detail');
    if (sol) sol.open = true;
  };
}

function renderManualExercise(state, area, lesson, exercise) {
  const btnRow = document.createElement('div');
  btnRow.className = 'lesson-nav';
  btnRow.style.borderTop = 'none';
  btnRow.style.paddingTop = '0';
  btnRow.innerHTML = `
    <span class="kolh-text-dim" style="font-size: 13px;">Cuando hayas hecho la practica en tu Rocky real, marca como completado.</span>
    <span class="lesson-nav__spacer"></span>
    <button id="manual-complete-btn" class="kolh-btn kolh-btn-primary">Marcar completado</button>
  `;
  area.appendChild(btnRow);

  const result = document.createElement('div');
  result.className = 'exercise-result';
  result.id = 'ex-result';
  area.appendChild(result);

  document.getElementById('manual-complete-btn').onclick = () => {
    showResult(true, ['Ejercicio marcado como completado.']);
    state.currentExerciseSolved = true;
    advanceExerciseOrLesson(state, lesson);
  };
}

function ensureTerminal(state) {
  const container = document.getElementById('terminal');
  if (!container) return;
  if (state.shell) {
    try { state.shell.destroy(); } catch (e) { /* noop */ }
    state.shell = null;
  }
  state.shell = createTerminal({
    container, fs: state.fs, hostname: 'rocky-vm', user: 'kolh',
    options: { rows: 16, cols: 100 }
  });
  registerAllCommands(state.shell);
  state.shell.start();

  state.outputBuffer = '';
  const origWrite = state.shell.term.write.bind(state.shell.term);
  state.shell.term.write = (s) => {
    state.outputBuffer += s;
    return origWrite(s);
  };
}

async function applyExerciseScenario(state, exercise) {
  state.fs.restore(state.initialFsSnapshot);
  if (state.shell) {
    state.shell.shellState.cwd = '/home/kolh';
    state.shell.shellState.env.PWD = '/home/kolh';
    state.shell.shellState.isRoot = false;
    state.shell.shellState.history = [];
  }

  let scenario = null;
  if (exercise.escenarioInicial) {
    try {
      scenario = await loadCurrentLevelScenario(exercise.escenarioInicial);
      if (scenario.fsSnapshot) state.fs.restore(scenario.fsSnapshot);
      if (scenario.shellSnapshot && state.shell) {
        Object.assign(state.shell.shellState, scenario.shellSnapshot);
      }
      // fsExtensions: archivos a anadir al FS via fs.write/fs.mkdir
      if (Array.isArray(scenario.fsExtensions)) {
        for (const ext of scenario.fsExtensions) {
          if (ext.type === 'dir') {
            state.fs.mkdir(ext.path, { recursive: true, owner: ext.owner || 'root', group: ext.group || 'root', perms: ext.perms || 'rwxr-xr-x' });
          } else {
            state.fs.write(ext.path, ext.content || '', { owner: ext.owner || 'root', group: ext.group || 'root', perms: ext.perms || 'rw-r--r--' });
          }
        }
      }
    } catch (e) {
      // sin escenario: sigue con default
    }
  }

  if (state.shell) {
    const desc = scenario && scenario.descripcion ? scenario.descripcion : 'estado inicial';
    state.shell.term.write(`\r\n\x1b[2m[Escenario: ${desc}]\x1b[0m\r\n`);
  }
  if (scenario && Array.isArray(scenario.preExec) && state.shell) {
    for (const cmd of scenario.preExec) state.shell.exec(cmd);
  }

  state.outputBuffer = '';
  state.cmdsBeforeExercise = state.shell ? state.shell.shellState.history.length : 0;

  if (state.shell) {
    state.shell.term.write('\r\n');
    state.shell._writePrompt && state.shell._writePrompt();
  }
}

function verifyExercise(state, lesson, exercise) {
  const newCmds = state.shell.shellState.history.slice(state.cmdsBeforeExercise);
  const cleanOutput = state.outputBuffer.replace(/\x1b\[[0-9;]*m/g, '');
  const ctx = {
    fs: state.fs,
    shell: state.shell.shellState,
    lastOutput: cleanOutput,
    executedCommands: newCmds
  };
  const result = validate(exercise, ctx);
  showResult(result.ok, result.errors.length ? result.errors : ['Ejercicio correcto.']);
  state.currentExerciseSolved = result.ok;
  if (result.ok) {
    const verifyBtn = document.getElementById('verify-btn');
    if (verifyBtn) {
      verifyBtn.textContent = state.currentExerciseIdx < lesson.ejercicios.length - 1 ? 'Siguiente ejercicio' : 'Completar leccion';
      verifyBtn.onclick = () => advanceExerciseOrLesson(state, lesson);
    }
  }
}

function advanceExerciseOrLesson(state, lesson) {
  const total = lesson.ejercicios ? lesson.ejercicios.length : 0;
  if (state.currentExerciseIdx < total - 1) {
    const exArea = document.getElementById('exercise-area');
    renderExercise(state, exArea, lesson, lesson.ejercicios[state.currentExerciseIdx + 1], state.currentExerciseIdx + 1);
  } else {
    completeCurrentLesson(state);
  }
}

function completeCurrentLesson(state) {
  const elapsed = Math.round((Date.now() - state.lessonStartTime) / 1000);
  Progress.markLessonComplete(state.levelNum, state.currentModuleId, state.currentLessonId, { time: elapsed });
  renderSidebar(state);
  updateHeaderStats(state);

  const idx = state.flatLessons.findIndex(i => i.lessonId === state.currentLessonId);
  const next = state.flatLessons[idx + 1];
  if (next && !isLessonLocked(state, next.moduleId, next.lessonId)) {
    setTimeout(() => openLesson(state, next.lessonId), 800);
  } else {
    showResult(true, ['Leccion completa. Avanza al siguiente modulo desde el sidebar, o continua con el proyecto final si ya estas al final del nivel.']);
  }
}

function showResult(ok, messages) {
  const el = document.getElementById('ex-result');
  if (!el) return;
  el.className = 'exercise-result ' + (ok ? 'is-success' : 'is-error');
  const title = ok ? 'OK' : 'Aun no';
  el.innerHTML = `<strong>${title}:</strong>${messages.length > 1 ? '<ul>' + messages.map(m => `<li>${escapeHtml(m)}</li>`).join('') + '</ul>' : ' ' + escapeHtml(messages[0])}`;
}

function clearResult(state) {
  const el = document.getElementById('ex-result');
  if (el) { el.className = 'exercise-result'; el.innerHTML = ''; }
  const verifyBtn = document.getElementById('verify-btn');
  if (verifyBtn) {
    verifyBtn.textContent = 'Verificar';
    const item = state.flatLessons.find(i => i.lessonId === state.currentLessonId);
    const exercise = item.lesson.ejercicios[state.currentExerciseIdx];
    verifyBtn.onclick = () => verifyExercise(state, item.lesson, exercise);
  }
}

/* ===== Lesson nav ===== */
function renderLessonNav(state, area, lesson) {
  const nav = document.createElement('div');
  nav.className = 'lesson-nav';

  const idx = state.flatLessons.findIndex(i => i.lessonId === lesson.id);
  const prev = state.flatLessons[idx - 1];
  const next = state.flatLessons[idx + 1];

  const prevBtn = document.createElement('button');
  prevBtn.className = 'kolh-btn kolh-btn-secondary';
  prevBtn.textContent = '< Anterior';
  prevBtn.disabled = !prev;
  if (prev) prevBtn.addEventListener('click', () => openLesson(state, prev.lessonId));

  const nextBtn = document.createElement('button');
  nextBtn.className = 'kolh-btn kolh-btn-secondary';
  nextBtn.textContent = 'Siguiente >';
  nextBtn.disabled = !next || (next && isLessonLocked(state, next.moduleId, next.lessonId));
  if (next && !nextBtn.disabled) nextBtn.addEventListener('click', () => openLesson(state, next.lessonId));

  const spacer = document.createElement('span');
  spacer.className = 'lesson-nav__spacer';

  nav.appendChild(prevBtn);
  nav.appendChild(spacer);

  if (lesson.tipo === 'teoria') {
    const readBtn = document.createElement('button');
    readBtn.className = 'kolh-btn kolh-btn-primary';
    readBtn.textContent = isLessonCompleted(state, state.currentModuleId, lesson.id) ? 'Marcada como leida' : 'Marcar como leida';
    readBtn.addEventListener('click', () => completeCurrentLesson(state));
    nav.appendChild(readBtn);
  } else if (lesson.tipo === 'quiz') {
    const submitBtn = document.createElement('button');
    submitBtn.className = 'kolh-btn kolh-btn-primary';
    submitBtn.textContent = 'Calificar quiz';
    submitBtn.addEventListener('click', () => submitQuiz(state, lesson));
    nav.appendChild(submitBtn);
  }

  nav.appendChild(nextBtn);
  area.appendChild(nav);
}

function submitQuiz(state, lesson) {
  const form = document.getElementById('quiz-form');
  if (!form) return;
  const answers = {};
  const expected = {};
  for (const q of lesson.contenido.preguntas) {
    expected[q.id] = q.respuesta;
    const sel = form.querySelector(`input[name="${q.id}"]:checked`);
    answers[q.id] = sel ? sel.value : null;
  }
  const result = validate({ validacion: { tipo: 'quiz', esperado: expected } }, { quizAnswers: answers });

  for (const q of lesson.contenido.preguntas) {
    const qEl = form.querySelector(`.quiz-question[data-qid="${q.id}"]`);
    if (!qEl) continue;
    qEl.classList.remove('is-correct', 'is-wrong');
    if (answers[q.id] === q.respuesta) qEl.classList.add('is-correct');
    else qEl.classList.add('is-wrong');
    const explain = qEl.querySelector('.quiz-explanation');
    if (explain) explain.classList.add('is-visible');
  }

  if (result.ok) {
    completeCurrentLesson(state);
  } else {
    let banner = document.getElementById('quiz-banner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'quiz-banner';
      banner.className = 'kolh-error';
      form.parentNode.insertBefore(banner, form);
    }
    banner.textContent = `Respuestas incorrectas: ${result.errors.length}. Revisa las marcadas en rojo y vuelve a intentar.`;
  }
}

/* ===== Reset, export, import ===== */
function setupResetButton(state) {
  const btn = document.getElementById('reset-progress');
  if (!btn) return;
  btn.addEventListener('click', () => {
    if (confirm(`Borrar TODO el progreso del Nivel ${state.levelNum}? Esta accion no se puede deshacer.`)) {
      Progress.resetProgress();
      renderSidebar(state);
      openLesson(state, state.flatLessons[0].lessonId);
      updateHeaderStats(state);
    }
  });
}

function setupExportImport(state) {
  const exportBtn = document.getElementById('export-progress');
  const importBtn = document.getElementById('import-progress');
  const importInput = document.getElementById('import-progress-input');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      const blob = Progress.exportToJSON();
      downloadBlob(blob, suggestedExportFilename());
    });
  }
  if (importBtn && importInput) {
    importBtn.addEventListener('click', () => importInput.click());
    importInput.addEventListener('change', async () => {
      const file = importInput.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        const summary = Progress.summarizeImport(data);
        if (!summary.valid) { alert('Archivo no valido: ' + summary.error); return; }
        if (confirm(`Importar progreso?\n\nLecciones completadas: ${summary.lessonsCompleted}\nAchievements: ${summary.achievements}\nTiempo total: ${summary.totalTime}s\nExportado: ${summary.exportedAt || 'desconocido'}\n\nEsto sobrescribe tu progreso actual.`)) {
          Progress.importFromJSON(data);
          location.reload();
        }
      } catch (e) {
        alert('Error al importar: ' + e.message);
      }
      importInput.value = '';
    });
  }
}

function suggestedExportFilename() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const ts = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  return `kolh-academy-progreso-${ts}.json`;
}

function downloadBlob(text, filename) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ===== Shortcuts ===== */
function attachGlobalShortcuts(state) {
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      const verifyBtn = document.getElementById('verify-btn');
      if (verifyBtn && !verifyBtn.disabled) verifyBtn.click();
    }
  });
}

/* ===== Helpers ===== */
function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export { escapeHtml };
