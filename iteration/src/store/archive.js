const KEY = 'iteration.specimens.v1';

export function loadSpecimens() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function nextSpecimenId(list) {
  return list.reduce((max, s) => Math.max(max, Number(s.id) || 0), 0) + 1;
}

export function saveSpecimen(spec) {
  const list = loadSpecimens();
  const record = { ...spec, id: nextSpecimenId(list), createdAt: Date.now() };
  list.push(record);
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* 存储不可用时静默放弃，不影响本局 */
  }
  return record;
}

export function clearSpecimens() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
