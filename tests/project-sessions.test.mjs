import test from 'node:test';
import assert from 'node:assert/strict';
import { validateConfig } from '../src/core.mjs';
import { archiveDaysOf } from '../src/project-settings.mjs';
import {
  DAY_MS,
  DEFAULT_ARCHIVE_DAYS,
  PROJECT_SESSIONS_PATH,
  ProjectSessionStore,
  archiveExpiredProjectSessions,
  isProjectSession,
} from '../src/project-sessions.mjs';

const route = { agentKind: 'codex', providerId: 'local', model: 'test', effort: 'high', fastMode: false };
const baseConfig = { execution: { project: 'C:/project', route }, bots: [{ id: 'a', name: 'A', companionId: 'project-a', enabled: true }] };

function makeFs(initial = {}) {
  const files = { ...initial };
  const fs = async req => {
    if (req.op === 'read') return Object.hasOwn(files, req.path) ? { ok: true, content: files[req.path] } : { ok: false, errorCode: 'NOT_FOUND' };
    if (req.op === 'write') { files[req.path] = req.content; return { ok: true }; }
    return { ok: false, errorCode: 'UNSUPPORTED' };
  };
  return { fs, files };
}

test('archiveDays validates 1–7 integer range and defaults to 3 without mutating legacy configs', () => {
  const plain = validateConfig(baseConfig);
  assert.equal(Object.hasOwn(plain.execution, 'archiveDays'), false);
  assert.equal(archiveDaysOf(plain.execution), DEFAULT_ARCHIVE_DAYS);
  for (const days of [1, 3, 7]) {
    const valid = validateConfig({ ...baseConfig, execution: { ...baseConfig.execution, archiveDays: days } });
    assert.equal(valid.execution.archiveDays, days);
    assert.equal(archiveDaysOf(valid.execution), days);
  }
  for (const bad of [0, 8, -1, 2.5, '3', null]) {
    assert.throws(() => validateConfig({ ...baseConfig, execution: { ...baseConfig.execution, archiveDays: bad } }), { code: 'INVALID_CONFIG' });
  }
});

test('ProjectSessionStore persists to fs, imports legacy KV sessions once, and prunes only oldest archived entries', async () => {
  const { fs, files } = makeFs();
  const store = new ProjectSessionStore();
  const t0 = 10 * DAY_MS;
  const loaded = await store.load(fs, ['legacy-1', 'legacy-2', 'legacy-1'], t0);
  assert.equal(loaded.imported, true);
  assert.equal(loaded.hasLegacy, true);
  store.touch('live-1', t0 + 1000);
  store.markArchived('legacy-1', t0 + 2000);
  store.markArchived('legacy-2', t0 + 3000);
  await store.persist(fs, { canPruneArchived: true, maxArchivedRetained: 1 });
  assert.equal(store.has('legacy-1'), false);
  assert.equal(store.has('legacy-2'), true);
  assert.equal(store.has('live-1'), true);

  const reloaded = new ProjectSessionStore();
  await reloaded.load(fs, [], t0 + 5000);
  assert.equal(reloaded.has('legacy-2'), true);
  assert.equal(reloaded.get('legacy-2').archived, true);
  assert.equal(reloaded.has('live-1'), true);
  assert.equal(reloaded.get('live-1').archived, false);

  files[PROJECT_SESSIONS_PATH] = '{corrupt';
  await assert.rejects(() => new ProjectSessionStore().load(fs, []), { code: 'SESSION_STORE_FAILED' });
});

test('archiveExpiredProjectSessions archives then reveals hidden tasks, leaves active/recent/busy tasks untouched, and retries reveal failures', async () => {
  const { fs, files } = makeFs();
  const store = new ProjectSessionStore();
  const now = 10 * DAY_MS;
  store.touch('hidden-old', now - 4 * DAY_MS);
  store.touch('visible-old', now - 5 * DAY_MS);
  store.touch('busy-old', now - 4 * DAY_MS);
  store.touch('active-old', now - 4 * DAY_MS);
  store.touch('recent-hidden', now - 2 * DAY_MS);
  store.touch('deleted-old', now - 6 * DAY_MS);
  store.touch('reveal-fail', now - 4 * DAY_MS);
  await store.persist(fs);

  const taskState = new Map([
    ['hidden-old', { taskId: 'hidden-old', status: 'active', hidden: true }],
    ['visible-old', { taskId: 'visible-old', status: 'active', hidden: false }],
    ['busy-old', { taskId: 'busy-old', status: 'active', hidden: true }],
    ['active-old', { taskId: 'active-old', status: 'active', hidden: true }],
    ['recent-hidden', { taskId: 'recent-hidden', status: 'active', hidden: true }],
    ['reveal-fail', { taskId: 'reveal-fail', status: 'active', hidden: true }],
  ]);
  const calls = [];
  let failRevealOnce = true;
  const tasks = {
    capabilities: async () => ({ hiddenTasks: true, operations: ['get', 'archive', 'setHidden'] }),
    get: async ({ taskId }) => {
      const task = taskState.get(taskId);
      if (!task) throw Object.assign(new Error('not found'), { code: 'TASK_NOT_FOUND' });
      return { ...task };
    },
    archive: async ({ taskId }) => {
      calls.push(['archive', taskId]);
      if (taskId === 'busy-old') throw Object.assign(new Error('busy'), { code: 'TASK_BUSY' });
      taskState.get(taskId).status = 'archived';
      return { ...taskState.get(taskId) };
    },
    setHidden: async ({ taskId, hidden }) => {
      calls.push(['setHidden', taskId, hidden]);
      if (taskId === 'reveal-fail' && failRevealOnce) {
        failRevealOnce = false;
        throw Object.assign(new Error('temporary error'), { code: 'HOST_NOT_READY' });
      }
      taskState.get(taskId).hidden = hidden;
      return { ...taskState.get(taskId) };
    },
  };
  const forgotten = [];
  const first = await archiveExpiredProjectSessions({
    store, tasks, fs, archiveDays: 3, getActiveIds: () => new Set(['active-old']),
    onArchived: id => forgotten.push(id), now: () => now,
  });
  assert.equal(first.archived, 2);
  // Hidden task must be archived BEFORE setHidden(false) so it moves straight to the project's Archived list.
  const hiddenArchiveIdx = calls.findIndex(c => c[0] === 'archive' && c[1] === 'hidden-old');
  const hiddenRevealIdx = calls.findIndex(c => c[0] === 'setHidden' && c[1] === 'hidden-old' && c[2] === false);
  assert.ok(hiddenArchiveIdx >= 0 && hiddenRevealIdx > hiddenArchiveIdx);
  assert.deepEqual(taskState.get('hidden-old'), { taskId: 'hidden-old', status: 'archived', hidden: false });
  assert.deepEqual(taskState.get('visible-old'), { taskId: 'visible-old', status: 'archived', hidden: false });
  assert.equal(calls.some(c => c[0] === 'setHidden' && c[1] === 'visible-old'), false);
  assert.equal(taskState.get('busy-old').status, 'active');
  assert.equal(taskState.get('active-old').status, 'active');
  assert.equal(taskState.get('recent-hidden').status, 'active');
  assert.equal(store.has('deleted-old'), false);
  assert.equal(store.get('reveal-fail').archived, false);
  assert.deepEqual(forgotten.sort(), ['hidden-old', 'visible-old']);

  // Second pass retries only reveal for already-archived reveal-fail and succeeds without re-archiving.
  const second = await archiveExpiredProjectSessions({
    store, tasks, fs, archiveDays: 3, getActiveIds: () => new Set(['active-old']), now: () => now + 1000,
  });
  assert.equal(second.archived, 1);
  assert.deepEqual(taskState.get('reveal-fail'), { taskId: 'reveal-fail', status: 'archived', hidden: false });
  assert.equal(store.get('reveal-fail').archived, true);
  assert.ok(files[PROJECT_SESSIONS_PATH]);
});

test('isProjectSession checks local ledger first and falls back to host task ownership', async () => {
  const store = new ProjectSessionStore();
  store.touch('known-local', 1000);
  const hostOwned = new Set(['pruned-old-task']);
  const tasks = {
    get: async ({ taskId }) => {
      if (hostOwned.has(taskId)) return { taskId, status: 'archived', hidden: false };
      throw Object.assign(new Error('not found'), { code: 'TASK_NOT_FOUND' });
    },
  };
  assert.equal(await isProjectSession('known-local', { store, tasks }), true);
  assert.equal(await isProjectSession('pruned-old-task', { store, tasks }), true);
  assert.equal(await isProjectSession('desktop-task', { store, tasks }), false);
  assert.equal(await isProjectSession('in-flight', { store, tasks, activeIds: new Set(['in-flight']) }), true);

  // Electron contextBridge strips custom `.code` on Errors thrown by convenience helpers;
  // passing the raw pipe `send` preserves TASK_NOT_FOUND and host ownership cleanly.
  const strippedTasks = { get: async () => { throw new Error('Task not found'); } };
  const rawSend = async req => {
    assert.equal(req.type, 'tasks-request');
    assert.equal(req.kind, 'get');
    return hostOwned.has(req.taskId)
      ? { ok: true, data: { taskId: req.taskId, status: 'archived', hidden: false } }
      : { ok: false, error: { code: 'TASK_NOT_FOUND', message: 'Task not found' } };
  };
  assert.equal(await isProjectSession('desktop-task', { store, tasks: strippedTasks, send: rawSend }), false);
  assert.equal(await isProjectSession('pruned-old-task', { store, tasks: strippedTasks, send: rawSend }), true);
});
