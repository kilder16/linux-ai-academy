/* ==========================================================================
   KOLH Academy - Loader de contenido (lecciones.json y escenarios)
   ==========================================================================
   Fetch + cache de archivos JSON. Diseñado para usarse desde:
     - portal:        loadJson('nivel-1-basico/lecciones.json')
     - nivelN.html:   loadCurrentLevelLessons()  (usa './lecciones.json')
     - escenarios:    loadCurrentLevelScenario('ej1')

   Las funciones que dependen de fetch son async. La cache es in-memory
   por URL (no persistida) - ideal para evitar refetches durante una sesion
   sin invalidar entre recargas.

   API:
     loadJson(url)                            -> Promise<any>
     loadCurrentLevelLessons()                -> Promise<lessons>   (./lecciones.json)
     loadCurrentLevelScenario(scenarioId)     -> Promise<scenario>  (./escenarios/<id>.json)
     clearCache()
     LEVEL_PATHS                              -> map level -> carpeta

   Tipos esperados:
     lessons.json:
       { nivel, titulo, duracionEstimada, modulos: [...] }
     escenarios/<id>.json:
       { id, descripcion, fsSnapshot, shellSnapshot? }
   ========================================================================== */

const CACHE = new Map();

export const LEVEL_PATHS = {
  1: 'nivel-1-basico',
  2: 'nivel-2-intermedio',
  3: 'nivel-3-avanzado',
  4: 'nivel-4-experto'
};

export async function loadJson(url) {
  if (CACHE.has(url)) return CACHE.get(url);
  let res;
  try {
    res = await fetch(url, { cache: 'no-cache' });
  } catch (e) {
    throw new Error(`No se pudo conectar para descargar '${url}': ${e.message}`);
  }
  if (!res.ok) {
    throw new Error(`No se pudo cargar '${url}': HTTP ${res.status} ${res.statusText}`);
  }
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    throw new Error(`JSON invalido en '${url}': ${e.message}`);
  }
  CACHE.set(url, data);
  return data;
}

// Para usar desde nivelN.html: lecciones esta junto a ese HTML
export async function loadCurrentLevelLessons() {
  return loadJson('./lecciones.json');
}

// Para usar desde nivelN.html: escenarios viven en ./escenarios/<id>.json
export async function loadCurrentLevelScenario(scenarioId) {
  return loadJson(`./escenarios/${scenarioId}.json`);
}

// Para uso desde portal o test pages
export async function loadLessonsFor(level, baseUrl = '') {
  const folder = LEVEL_PATHS[level];
  if (!folder) throw new Error(`Nivel desconocido: ${level}`);
  const url = baseUrl ? `${baseUrl}/${folder}/lecciones.json` : `${folder}/lecciones.json`;
  return loadJson(url);
}

export async function loadScenarioFor(level, scenarioId, baseUrl = '') {
  const folder = LEVEL_PATHS[level];
  if (!folder) throw new Error(`Nivel desconocido: ${level}`);
  const url = baseUrl
    ? `${baseUrl}/${folder}/escenarios/${scenarioId}.json`
    : `${folder}/escenarios/${scenarioId}.json`;
  return loadJson(url);
}

export function clearCache() {
  CACHE.clear();
}

// Util: aplica un escenario al fs y al shell (si vienen snapshots)
export function applyScenario(scenario, fs, shell) {
  if (!scenario) return;
  if (scenario.fsSnapshot && fs && typeof fs.restore === 'function') {
    fs.restore(scenario.fsSnapshot);
  }
  if (scenario.shellSnapshot && shell && typeof shell.restoreShell === 'function') {
    shell.restoreShell(scenario.shellSnapshot);
  }
}
