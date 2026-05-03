/* ==========================================================================
   KOLH Academy - Sistema de tracking de progreso
   ==========================================================================
   Persiste el progreso en localStorage. Estructura inspirada en la spec
   de PROMPT_MAESTRO seccion 4.

   API:
     getProgress()                    -> objeto Progress
     saveProgress(p)
     resetProgress()
     markLessonComplete(level, mod, lesson, opts?)
     markLessonStarted(level, mod, lesson)
     getLevelProgress(level)          -> 0-100
     unlockedLevels()                 -> array de niveles desbloqueados
     isLevelUnlocked(level)           -> bool
     addAchievement(id)
     hasAchievement(id)
     getStats()                       -> resumen para UI
   ========================================================================== */

const STORAGE_KEY = 'kolh-academy-progress';

// Cantidad esperada de lecciones por nivel (segun el plan en PROMPT_MAESTRO).
// Se ajustara cuando los lecciones.json reales esten en su sitio.
export const LESSONS_EXPECTED = { 1: 34, 2: 26, 3: 17, 4: 20 };

// Achievements disponibles
export const ACHIEVEMENTS = {
  'first-command': { name: 'Primer comando', desc: 'Ejecutaste tu primer comando' },
  'permission-pro': { name: 'Permission Pro', desc: '5 ejercicios de chmod sin error' },
  'sudo-master': { name: 'Sudo Master', desc: 'Usaste sudo correctamente 10 veces' },
  'service-keeper': { name: 'Service Keeper', desc: 'Configuraste tu primer servicio systemd' },
  'docker-deployer': { name: 'Docker Deployer', desc: 'Desplegaste tu primer stack con compose' },
  'gpu-summoner': { name: 'GPU Summoner', desc: 'Ejecutaste tu primer modelo en GPU' },
  'rag-architect': { name: 'RAG Architect', desc: 'Desplegaste un RAG completo' },
  'production-ready': { name: 'Production Ready', desc: 'Completaste el proyecto final del Nivel 4' }
};

const DEFAULT_PROGRESS = {
  user: 'KOLH',
  startedAt: null,
  lastAccess: null,
  totalTime: 0,           // segundos
  achievements: [],
  levels: {
    1: { started: false, completed: false, modules: {} },
    2: { started: false, completed: false, modules: {} },
    3: { started: false, completed: false, modules: {} },
    4: { started: false, completed: false, modules: {} }
  }
};

function cloneDefault() {
  return JSON.parse(JSON.stringify(DEFAULT_PROGRESS));
}

function isStorageAvailable() {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem('__kolh_test', '1');
    localStorage.removeItem('__kolh_test');
    return true;
  } catch (e) {
    return false;
  }
}

const HAS_STORAGE = isStorageAvailable();
let memoryProgress = null;

export function getProgress() {
  if (!HAS_STORAGE) {
    if (!memoryProgress) memoryProgress = cloneDefault();
    return memoryProgress;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneDefault();
    const parsed = JSON.parse(raw);
    return mergeWithDefault(parsed);
  } catch (e) {
    console.warn('[KOLH Progress] Datos corruptos, reseteando.', e);
    return cloneDefault();
  }
}

function mergeWithDefault(data) {
  const def = cloneDefault();
  const out = Object.assign({}, def, data);
  out.levels = Object.assign({}, def.levels, data.levels || {});
  for (const k of Object.keys(out.levels)) {
    out.levels[k] = Object.assign({}, def.levels[k] || { started: false, completed: false, modules: {} }, out.levels[k] || {});
    if (!out.levels[k].modules) out.levels[k].modules = {};
  }
  if (!Array.isArray(out.achievements)) out.achievements = [];
  return out;
}

export function saveProgress(p) {
  p.lastAccess = new Date().toISOString();
  if (!p.startedAt) p.startedAt = p.lastAccess;
  if (HAS_STORAGE) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } else {
    memoryProgress = p;
  }
  return p;
}

export function resetProgress() {
  if (HAS_STORAGE) localStorage.removeItem(STORAGE_KEY);
  memoryProgress = null;
}

function ensureModule(p, level, moduleId) {
  if (!p.levels[level]) p.levels[level] = { started: false, completed: false, modules: {} };
  if (!p.levels[level].modules[moduleId]) {
    p.levels[level].modules[moduleId] = { started: false, completed: false, currentLesson: null, lessons: {} };
  }
  return p.levels[level].modules[moduleId];
}

export function markLessonStarted(level, moduleId, lessonId) {
  const p = getProgress();
  const mod = ensureModule(p, level, moduleId);
  mod.started = true;
  mod.currentLesson = lessonId;
  if (!mod.lessons[lessonId]) {
    mod.lessons[lessonId] = { started: true, completed: false, score: null, time: 0, startedAt: new Date().toISOString() };
  } else {
    mod.lessons[lessonId].started = true;
  }
  p.levels[level].started = true;
  return saveProgress(p);
}

export function markLessonComplete(level, moduleId, lessonId, opts = {}) {
  const p = getProgress();
  const mod = ensureModule(p, level, moduleId);
  mod.lessons[lessonId] = Object.assign({}, mod.lessons[lessonId] || {}, {
    started: true,
    completed: true,
    score: opts.score ?? 100,
    time: opts.time ?? (mod.lessons[lessonId]?.time || 0),
    completedAt: new Date().toISOString()
  });
  if (typeof opts.time === 'number') p.totalTime += opts.time;
  p.levels[level].started = true;

  // Marcar nivel como completado si llegamos al 100%
  if (getLevelProgressFromObject(p, level) >= 100) {
    p.levels[level].completed = true;
  }
  return saveProgress(p);
}

function getLevelProgressFromObject(p, level) {
  const lvl = p.levels[level];
  if (!lvl) return 0;
  const expected = LESSONS_EXPECTED[level] || 1;
  let completed = 0;
  for (const modId of Object.keys(lvl.modules || {})) {
    const lessons = lvl.modules[modId].lessons || {};
    completed += Object.values(lessons).filter(l => l.completed).length;
  }
  return Math.min(100, Math.round((completed / expected) * 100));
}

export function getLevelProgress(level) {
  return getLevelProgressFromObject(getProgress(), level);
}

// Nivel N+1 desbloqueado cuando Nivel N esta al 80%
export function unlockedLevels() {
  const unlocked = [1];
  for (let n = 1; n <= 3; n++) {
    if (getLevelProgress(n) >= 80) unlocked.push(n + 1);
  }
  return unlocked;
}

export function isLevelUnlocked(level) {
  return unlockedLevels().includes(level);
}

export function addAchievement(id) {
  if (!ACHIEVEMENTS[id]) console.warn('[KOLH Progress] Achievement desconocido:', id);
  const p = getProgress();
  if (!p.achievements.includes(id)) {
    p.achievements.push(id);
    saveProgress(p);
    return true;  // recien desbloqueado
  }
  return false;
}

export function hasAchievement(id) {
  return getProgress().achievements.includes(id);
}

/* ----- Export / Import ----------------------------------------------------- */
const EXPORT_VERSION = '1.0';
const EXPORT_SIGNATURE = 'kolh-academy-progress';

// Devuelve una cadena JSON serializable con todo el progreso + metadata.
export function exportToJSON() {
  const p = getProgress();
  const wrapper = {
    signature: EXPORT_SIGNATURE,
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    progress: p
  };
  return JSON.stringify(wrapper, null, 2);
}

// Inspecciona un objeto importado y devuelve un resumen con bandera valid/error.
export function summarizeImport(data) {
  if (!data || typeof data !== 'object') return { valid: false, error: 'JSON vacio o invalido' };
  if (data.signature !== EXPORT_SIGNATURE) return { valid: false, error: 'firma desconocida (no es un export de KOLH Academy)' };
  if (!data.progress || typeof data.progress !== 'object') return { valid: false, error: 'falta el campo progress' };

  const p = data.progress;
  let lessonsCompleted = 0;
  if (p.levels) {
    for (const lvl of Object.values(p.levels)) {
      if (lvl && lvl.modules) {
        for (const mod of Object.values(lvl.modules)) {
          if (mod && mod.lessons) {
            lessonsCompleted += Object.values(mod.lessons).filter(l => l && l.completed).length;
          }
        }
      }
    }
  }
  return {
    valid: true,
    lessonsCompleted,
    achievements: (p.achievements || []).length,
    totalTime: p.totalTime || 0,
    exportedAt: data.exportedAt,
    version: data.version
  };
}

// Sobrescribe el progreso actual con el del archivo importado.
export function importFromJSON(data) {
  const summary = summarizeImport(data);
  if (!summary.valid) throw new Error('Import invalido: ' + summary.error);
  const merged = mergeWithDefault(data.progress);
  saveProgress(merged);
  return merged;
}

export function getStats() {
  const p = getProgress();
  return {
    user: p.user,
    totalTime: p.totalTime,
    achievements: p.achievements.length,
    achievementList: p.achievements.slice(),
    startedAt: p.startedAt,
    lastAccess: p.lastAccess,
    levels: [1, 2, 3, 4].map(n => ({
      level: n,
      progress: getLevelProgressFromObject(p, n),
      unlocked: isLevelUnlocked(n),
      started: p.levels[n].started,
      completed: p.levels[n].completed
    }))
  };
}
