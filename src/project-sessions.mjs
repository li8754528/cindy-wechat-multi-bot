export const PROJECT_SESSIONS_PATH = 'project-sessions-v1.json';
export const DEFAULT_ARCHIVE_DAYS = 3;
export const MIN_ARCHIVE_DAYS = 1;
export const MAX_ARCHIVE_DAYS = 7;
export const DAY_MS = 24 * 60 * 60 * 1000;
export const MAX_ARCHIVED_RETAINED = 10000;

const validId = id => typeof id === 'string' && id.length > 0 && id.length <= 256;
const storeError = (message, code = 'SESSION_STORE_FAILED') => Object.assign(new Error(message), { code });

export class ProjectSessionStore {
  constructor() {
    this.records = new Map();
  }
  clear() {
    this.records.clear();
  }
  has(sessionId) {
    return validId(sessionId) && this.records.has(sessionId);
  }
  get(sessionId) {
    return this.records.get(sessionId);
  }
  touch(sessionId, at = Date.now()) {
    if (!validId(sessionId)) throw storeError('无效的项目会话标识。');
    const prev = this.records.get(sessionId);
    const nextAt = Number.isFinite(at) ? Math.max(0, Math.floor(at)) : Date.now();
    this.records.set(sessionId, { lastActiveAt: prev ? Math.max(prev.lastActiveAt, nextAt) : nextAt, archived: false });
  }
  markArchived(sessionId, at = Date.now()) {
    const prev = this.records.get(sessionId);
    if (!prev) return;
    const archivedAt = Number.isFinite(at) ? Math.max(0, Math.floor(at)) : Date.now();
    this.records.set(sessionId, { ...prev, archived: true, archivedAt });
  }
  remove(sessionId) {
    return this.records.delete(sessionId);
  }
  importLegacy(sessionIds, at = Date.now()) {
    if (!Array.isArray(sessionIds)) return false;
    let added = false;
    const stamp = Number.isFinite(at) ? Math.max(0, Math.floor(at)) : Date.now();
    for (const id of sessionIds) {
      if (!validId(id) || this.records.has(id)) continue;
      this.records.set(id, { lastActiveAt: stamp, archived: false });
      added = true;
    }
    return added;
  }
  dueForArchive(archiveDays = DEFAULT_ARCHIVE_DAYS, now = Date.now(), activeIds = new Set()) {
    const days = Number.isInteger(archiveDays) && archiveDays >= MIN_ARCHIVE_DAYS && archiveDays <= MAX_ARCHIVE_DAYS
      ? archiveDays : DEFAULT_ARCHIVE_DAYS;
    const cutoff = now - days * DAY_MS;
    const due = [];
    for (const [id, record] of this.records) {
      if (record.archived || activeIds.has(id)) continue;
      if (record.lastActiveAt <= cutoff) due.push({ id, lastActiveAt: record.lastActiveAt });
    }
    due.sort((a, b) => a.lastActiveAt - b.lastActiveAt);
    return due.map(item => item.id);
  }
  pruneArchived(maxRetained = MAX_ARCHIVED_RETAINED) {
    const archived = [];
    for (const [id, record] of this.records) if (record.archived) archived.push({ id, at: record.archivedAt ?? record.lastActiveAt });
    if (archived.length <= maxRetained) return 0;
    archived.sort((a, b) => a.at - b.at);
    const excess = archived.length - maxRetained;
    for (let i = 0; i < excess; i++) this.records.delete(archived[i].id);
    return excess;
  }
  serialize() {
    const sessions = Object.create(null);
    for (const [id, record] of this.records) {
      sessions[id] = {
        lastActiveAt: record.lastActiveAt,
        archived: record.archived === true,
        ...(record.archived === true && Number.isFinite(record.archivedAt) ? { archivedAt: record.archivedAt } : {}),
      };
    }
    return { schemaVersion: 1, sessions };
  }
  async load(fs, legacyIds = [], at = Date.now()) {
    const next = new ProjectSessionStore();
    const result = await fs({ op: 'read', root: 'data', path: PROJECT_SESSIONS_PATH });
    if (result?.errorCode !== 'NOT_FOUND') {
      if (!result?.ok) throw storeError('读取项目会话记录失败，请检查插件文件权限。');
      let parsed;
      try { parsed = JSON.parse(result.content); } catch { throw storeError('项目会话记录文件损坏，未覆盖原文件。'); }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || !parsed.sessions || typeof parsed.sessions !== 'object' || Array.isArray(parsed.sessions))
        throw storeError('项目会话记录格式无效，未覆盖原文件。');
      for (const [id, record] of Object.entries(parsed.sessions)) {
        if (!validId(id) || !record || typeof record !== 'object' || Array.isArray(record)) continue;
        const lastActiveAt = Number.isFinite(record.lastActiveAt) && record.lastActiveAt >= 0 ? Math.floor(record.lastActiveAt) : at;
        const archived = record.archived === true;
        const archivedAt = archived && Number.isFinite(record.archivedAt) && record.archivedAt >= 0 ? Math.floor(record.archivedAt) : undefined;
        next.records.set(id, { lastActiveAt, archived, ...(archivedAt !== undefined ? { archivedAt } : {}) });
      }
    }
    const imported = next.importLegacy(legacyIds, at);
    this.records = next.records;
    return { imported, hasLegacy: Array.isArray(legacyIds) && legacyIds.length > 0 };
  }
  async persist(fs, { canPruneArchived = false, maxArchivedRetained = MAX_ARCHIVED_RETAINED } = {}) {
    if (canPruneArchived) this.pruneArchived(maxArchivedRetained);
    const result = await fs({ op: 'write', root: 'data', path: PROJECT_SESSIONS_PATH, content: JSON.stringify(this.serialize()) });
    if (!result?.ok) throw storeError('保存项目会话记录失败，请检查插件文件权限。');
  }
}

async function readHostTask(taskId, { tasks, send } = {}) {
  // Prefer the public pipe envelope: Electron contextBridge can discard custom
  // `.code` properties on Errors thrown by convenience APIs such as cindy.tasks.get.
  if (typeof send === 'function') {
    const response = await send({ type: 'tasks-request', kind: 'get', taskId });
    if (response?.ok === true) return { found: true, task: response.data };
    if (response?.ok === false) return { found: false, code: response.error?.code };
  }
  if (typeof tasks?.get !== 'function') return { found: false, code: 'UNAVAILABLE' };
  try {
    return { found: true, task: await tasks.get({ taskId }) };
  } catch (error) {
    return { found: false, code: error?.code, error };
  }
}

export async function isProjectSession(sessionId, { store, tasks, send, activeIds, legacyIds } = {}) {
  if (!validId(sessionId)) return false;
  if (store?.has(sessionId) || activeIds?.has(sessionId) || legacyIds?.includes(sessionId)) return true;
  if (typeof send !== 'function' && typeof tasks?.get !== 'function') return false;
  const result = await readHostTask(sessionId, { tasks, send });
  if (result.found) return result.task?.taskId === sessionId;
  if (result.code === 'TASK_NOT_FOUND' || result.code === 'PERMISSION_DENIED' || result.code === 'UNAVAILABLE') return false;
  throw result.error ?? storeError('无法核实当前会话归属，未执行操作。', result.code || 'SOURCE_UNCERTAIN');
}

export async function archiveExpiredProjectSessions({
  store, tasks, send, fs, archiveDays = DEFAULT_ARCHIVE_DAYS, getActiveIds = () => new Set(),
  onArchived, now = Date.now, maxPerPass = 20, maxArchivedRetained = MAX_ARCHIVED_RETAINED,
}) {
  if (!store || typeof tasks?.capabilities !== 'function' || typeof tasks?.get !== 'function' || typeof tasks?.archive !== 'function')
    return { archived: 0, skipped: true };
  let caps;
  try { caps = await tasks.capabilities({}); } catch { return { archived: 0, skipped: true }; }
  if (!Array.isArray(caps?.operations) || !caps.operations.includes('archive')) return { archived: 0, skipped: true };
  const canReveal = caps.hiddenTasks === true && caps.operations.includes('setHidden') && typeof tasks.setHidden === 'function';
  const canPruneArchived = caps.operations.includes('get') && typeof tasks.get === 'function';
  const due = store.dueForArchive(archiveDays, now(), getActiveIds()).slice(0, maxPerPass);
  if (!due.length) return { archived: 0, hasMore: false };
  let archived = 0, dirty = false;
  for (const taskId of due) {
    if (getActiveIds().has(taskId)) continue;
    let lookup;
    try { lookup = await readHostTask(taskId, { tasks, send }); }
    catch { continue; }
    if (!lookup.found) {
      if (lookup.code === 'TASK_NOT_FOUND') { store.remove(taskId); dirty = true; }
      continue;
    }
    const task = lookup.task;
    if (!task || task.status === 'deleted') { store.remove(taskId); dirty = true; continue; }
    if (task.status !== 'archived') {
      try { await tasks.archive({ taskId }); }
      catch { continue; }
    }
    // Hidden tasks stay filtered out of Cindy's project archive list while hidden_at is set.
    // Archive first so clearing hidden_at moves the task straight into the project's Archived view.
    if (task.hidden === true && canReveal) {
      try { await tasks.setHidden({ taskId, hidden: false }); }
      catch { continue; }
    }
    store.markArchived(taskId, now());
    onArchived?.(taskId);
    archived++;
    dirty = true;
  }
  if (dirty) await store.persist(fs, { canPruneArchived, maxArchivedRetained });
  return { archived, hasMore: due.length === maxPerPass };
}
