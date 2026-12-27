import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { webcrypto } from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { BotManager } = require('../src/worker.cjs');
const code = () => readFileSync('wechat-companion/main.js', 'utf8');
test('per-Bot choice and model are saved independently and survive rename', async t => {
  const route={agentKind:'codex',providerId:'local',model:'default',effort:'high',fastMode:false};
  const shared={config:{execution:{project:'C:/project',route},bots:[{id:'a',name:'A',companionId:'buddy-a',enabled:false},{id:'b',name:'B',companionId:'buddy-b',enabled:false}]}};
  const host=makeHost(shared);t.after(()=>host.manager.close());
  assert.equal((await host.ui('save_bot_route',{id:'a',mode:'companion',companionId:'buddy-a'})).ok,true);
  const custom={...route,model:'custom',effort:'low'};
  assert.equal((await host.ui('save_bot_route',{id:'b',mode:'project',execution:{project:'',route:custom}})).ok,true);
  assert.equal(shared.config.bots[0].mode,'companion');assert.equal(shared.config.bots[1].execution.route.model,'custom');
  assert.equal(shared.config.execution.route.model,'default');
  await host.ui('pick_model',{id:'b'},'remote');assert.equal(shared.pickerOptions.initial.model,'custom');assert.equal(shared.pickerOptions.mobilePageId,'remote');
  assert.equal((await host.ui('upsert_binding',{id:'b',name:'renamed',companion_id:'buddy-b',enabled:false})).ok,true);
  assert.equal(shared.config.bots[1].mode,'project');assert.equal(shared.config.bots[1].execution.route.effort,'low');
  assert.equal((await host.ui('save_bot_route',{id:'b',execution:{project:'',route:null}})).ok,true);
  assert.equal(shared.config.bots[1].execution.route,null);
});
test('quiet settings are supported per project Bot and can be turned off on an older host', async t => {
  const route = { agentKind: 'codex', providerId: 'local', model: 'default', effort: 'high', fastMode: false };
  const shared = { quietSupported: true, imPermissionResult: { granted: false }, config: { execution: { project: 'C:/project', route }, bots: [
    { id: 'a', name: 'A', companionId: 'project-a', enabled: false, mode: 'project' },
    { id: 'b', name: 'B', companionId: 'buddy-b', enabled: false, mode: 'companion' },
  ] } };
  const host = makeHost(shared);
  t.after(() => host.manager.close());
  assert.equal((await host.ui('save_bot_route', { id: 'a', quiet: 'true' })).code, 'INVALID_CONFIG');
  assert.equal((await host.ui('save_bot_route', { id: 'b', quiet: true })).code, 'INVALID_CONFIG');
  assert.equal((await host.ui('save_bot_route', { id: 'a', quiet: true })).code, 'CONFIRMATION_REQUIRED');
  assert.equal(shared.config.bots[0].quiet, undefined);
  shared.imPermissionResult = { granted: true, grant: 'test-grant' };
  assert.equal((await host.ui('save_bot_route', { id: 'a', quiet: true }, 'phone')).ok, true);
  assert.equal(shared.imPermissionRequest.mobilePageId, 'phone');
  assert.equal(shared.config.bots[0].quiet, true);
  const reopened = await host.ui('list_bindings');
  assert.equal(reopened.result.canRunQuietly, true);
  assert.equal(JSON.stringify(reopened.result).includes('test-grant'), false);
  assert.equal(shared.config.quietGrants.a.grant, 'test-grant');
  const mount = snapshot => mountSettings(snapshot, async (action, args) => {
    if (action === 'list_bindings') return { ok: true, result: snapshot };
    if (action === 'list_projects') return { ok: true, result: { targets: [] } };
    const { ok, result, code, message } = await host.ui(action, args);
    return { ok, result, code, message };
  });
  const nodes = mount(reopened.result);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(nodes.get('bots').querySelectorAll('input').length, 1);
  assert.equal(nodes.get('bots').querySelectorAll('input')[0].checked, true);
  shared.quietSupported = false;
  const older = await host.ui('list_bindings');
  assert.equal(older.result.canRunQuietly, false);
  assert.equal((await host.ui('save_bot_route', { id: 'a', quiet: true })).code, 'QUIET_UNAVAILABLE');
  const legacyNodes = mount(older.result);
  await new Promise(resolve => setImmediate(resolve));
  const toggle = legacyNodes.get('bots').querySelectorAll('input')[0];
  assert.equal(toggle.disabled, false);
  toggle.checked = false;
  await toggle.onchange();
  assert.equal(shared.config.bots[0].quiet, undefined);
  assert.equal(legacyNodes.get('bots').querySelectorAll('input')[0].disabled, true);
});
test('concurrent quiet failures get one combined retry when the host limits toasts', async t => {
  const route = { agentKind: 'codex', providerId: 'local', model: 'default', effort: 'high', fastMode: false };
  const shared = {
    config: { execution: { project: 'C:/project', route }, bots: ['a', 'b'].map(id =>
      ({ id, name: id.toUpperCase(), companionId: `project-${id}`, enabled: true, mode: 'project', quiet: true })) },
    notifyResults: [{ ok: false, message: '提示过于频繁' }, { ok: true }],
  };
  const host = makeHost(shared);
  t.after(() => host.manager.close());
  await host.tool('list_bindings');
  for (const id of ['a', 'b']) {
    await host.event('wechat/inbound', {
      instanceId: host.manager.instanceId, requestId: id, botConfigId: id, generation: 1, text: 'hello',
    });
  }
  assert.equal(host.dispatches.length, 0);
  assert.equal(host.toasts.length, 1);
  assert.equal(host.timers.length, 1);
  await host.tickReceipt();
  assert.equal(host.toasts.length, 2);
  assert.match(host.toasts[1].text, /2 个微信 Bot/);
  assert.equal(host.timers.length, 0);
});
test('renaming preserves a connected project Bot and its in-flight reply', async t => {
  const route = { agentKind: 'codex', providerId: 'local', model: 'default', effort: 'high', fastMode: false };
  const shared = { config: { execution: { project: 'C:/project', route }, bots: [
    { id: 'a', name: 'A', companionId: 'project-a', enabled: true, mode: 'project', execution: { project: '', route: { ...route, model: 'custom' } } },
    { id: 'b', name: 'B', companionId: 'buddy-b', enabled: false, mode: 'companion' },
  ] } };
  const host = makeHost(shared); t.after(() => host.manager.close());
  assert.equal((await host.tool('begin_login', { id: 'a' })).ok, true);
  assert.equal((await host.tool('check_login', { id: 'a' })).result.connected, true);
  const state = host.manager.bot('a');
  const event = host.manager.ingest(state, state.generation, { message_id: 989, message_type: 1, from_user_id: 'peer', context_token: 'context', item_list: [{ type: 1, text_item: { text: 'hello' } }] }, false);
  host.manager.notifyInbound(await host.manager.prepareInbound(event)); await host.drainEvents();
  assert.equal(host.dispatches.length, 1);
  const previous = structuredClone(shared.config), login = shared.file, calls = host.nodeRequests.length;
  const renamed = await host.ui('rename_bot', { id: 'a', name: '  新名称  ' });
  assert.equal(renamed.ok, true); assert.equal(renamed.result.config.bots[0].name, '新名称');
  previous.bots[0].name = '新名称';
  assert.deepEqual(shared.config.bots, previous.bots); assert.deepEqual(shared.config.execution, previous.execution);
  assert.equal(Object.hasOwn(shared.config, 'projectSessions'), false);
  assert.equal(shared.file, login); assert.equal(host.nodeRequests.length, calls);
  assert.equal((await host.tool('reply_to_wechat', { text: 'answer', session_context: { session_id: 'session-a' } })).ok, true);
  assert.equal(host.deliveries.length, 1);
  host.manager.close();
  const restarted = makeHost(shared); t.after(() => restarted.manager.close());
  const restored = await restarted.tool('list_bindings');
  assert.equal(restored.result.config.bots[0].name, '新名称'); assert.equal(restored.result.runtime.bots[0].connected, true);
  assert.equal(restarted.qrCalls, 0);
});
test('rename validates input and preserves the old name on a config write failure even when Node is unavailable', async t => {
  const shared = { config: { bots: [{ id: 'a', name: 'A', companionId: 'project-a', enabled: false, mode: 'project' }] }, nodeStartupFailure: true, failConfigWrite: true };
  const host = makeHost(shared); t.after(() => host.manager.close());
  await new Promise(resolve => setImmediate(resolve));
  assert.equal((await host.ui('list_bindings')).result.startupError.code, 'NODE_START_TIMEOUT');
  const calls = host.nodeRequests.length;
  assert.equal((await host.ui('rename_bot', { id: 'missing', name: 'B' })).code, 'BOT_NOT_FOUND');
  for (const name of ['  ', 'x'.repeat(61), null]) {
    assert.equal((await host.ui('rename_bot', { id: 'a', name })).code, 'INVALID_CONFIG');
  }
  assert.equal((await host.ui('rename_bot', { id: 'a', name: 'B' })).code, 'CONFIG_SAVE_FAILED');
  assert.equal(shared.config.bots[0].name, 'A');
  assert.equal((await host.ui('rename_bot', { id: 'a', name: 'A' })).result.config.bots[0].name, 'A');
  shared.failConfigWrite = false;
  assert.equal((await host.ui('rename_bot', { id: 'a', name: 'B' })).ok, true);
  assert.equal(shared.config.bots[0].name, 'B'); assert.equal(host.nodeRequests.length, calls);
});
test('completing project settings with an unpaired Bot preserves another Bot in-flight reply', async t => {
  const shared={config:{bots:[{id:'a',name:'A',companionId:'buddy-a',enabled:true},{id:'b',name:'B',companionId:'',enabled:false}]},key:null,file:null};
  const host=makeHost(shared);t.after(()=>host.manager.close());
  await host.tool('begin_login',{id:'a'});await host.tool('check_login',{id:'a'});
  const state=host.manager.bot('a');const event=host.manager.ingest(state,state.generation,{message_id:990,message_type:1,from_user_id:'peer',context_token:'context',item_list:[{type:1,text_item:{text:'hello'}}]},false);
  host.manager.notifyInbound(await host.manager.prepareInbound(event));await host.drainEvents();
  const saved=await host.ui('save_execution',{project:'C:/project',route:{agentKind:'codex',providerId:'local',model:'test',effort:'high',fastMode:false}});
  assert.equal(saved.ok,true);assert.equal(shared.config.bots[1].companionId,'project-b');
  const reply=await host.tool('reply_to_wechat',{text:'answer',session_context:{session_id:'session-a'}});
  assert.equal(reply.ok,true);assert.equal(host.deliveries.length,1);
});
test('a corrupt Bot memory can be manually cleared without blocking other settings', async t => {
  const shared={config:{bots:[{id:'a',name:'A',companionId:'buddy-a',enabled:false}]},memoryFiles:{'bot-memory-a.json':'broken-json'},nodeStartupFailure:true};
  const host=makeHost(shared);t.after(()=>host.manager.close());
  const snapshot=await host.ui('list_bindings');assert.equal(snapshot.ok,true);assert.ok(snapshot.result.memories[0].error);
  assert.equal((await host.ui('clear_memory',{id:'a'})).ok,true);
  assert.equal(JSON.parse(shared.memoryFiles['bot-memory-a.json']).text,'');
  assert.equal((await host.ui('list_bindings')).result.memories[0].error,undefined);
});
test('remote model and directory choices preserve the initiating page and directory saves immediately', async t => {
  const shared={config:{bots:[]},nodeStartupFailure:true};const host=makeHost(shared);t.after(()=>host.manager.close());
  await host.ui('pick_model',{},'remote-page');assert.equal(shared.pickerOptions.mobilePageId,'remote-page');
  await host.ui('pick_model');assert.equal(shared.pickerOptions.mobilePageId,undefined);
  const picked=await host.ui('pick_project',{},'remote-page');assert.equal(picked.ok,true);assert.equal(picked.result.ok,true);
  assert.equal(shared.workspaceOptions.mobilePageId,'remote-page');assert.equal(shared.workspaceOptions.mode,'pick');
  assert.equal(shared.config.execution.project,'C:/picked-project');assert.equal(shared.config.execution.route,null);
  shared.workspaceResult={ok:false,errorCode:'CANCELLED'};const cancelled=await host.ui('pick_project',{},'remote-page');
  assert.equal(cancelled.result.errorCode,'CANCELLED');assert.equal(shared.config.execution.project,'C:/picked-project');
});
test('settings and single-Bot clear remain usable when Node startup fails', async t => {
  const shared={config:{bots:[{id:'a',name:'A',companionId:'buddy-a',enabled:false},{id:'b',name:'B',companionId:'buddy-b',enabled:false}],botMemories:{a:{text:'tea'},b:{text:'coffee'}}},nodeStartupFailure:true};
  const host=makeHost(shared);t.after(()=>host.manager.close());
  const state=await host.ui('list_bindings');assert.equal(state.ok,true);assert.equal(state.result.config.bots.length,2);
  assert.equal((await host.ui('list_projects')).ok,true);
  assert.equal((await host.ui('save_execution',{project:'C:/project'})).ok,true);
  assert.equal(shared.config.execution.project,'C:/project');assert.equal(shared.config.execution.route,null);
  assert.equal((await host.ui('save_execution',{route:{agentKind:'codex',providerId:'local',model:'test',effort:'high',fastMode:false}})).ok,true);
  assert.equal(shared.config.execution.project,'C:/project');
  assert.equal((await host.ui('clear_memory',{id:'a'})).ok,true);
  assert.equal(JSON.parse(shared.memoryFiles['bot-memory-a.json']).text,'');assert.equal(JSON.parse(shared.memoryFiles['bot-memory-b.json']).text,'coffee');
  assert.equal((await host.ui('clear_memory',{id:'missing'})).ok,false);
});
test('project mode persists Bot memory, restores it on restart and rejects foreign task writes and proactive sends', async () => {
  const shared = { config: { execution: { project: 'C:/project', route: { agentKind: 'codex', providerId: 'local', model: 'test', effort: 'high', fastMode: false } },
    bots: [{ id:'a',name:'A',companionId:'buddy-a',enabled:true }] }, key:null,file:null };
  let host=makeHost(shared);
  await host.tool('list_bindings'); await host.tool('begin_login',{id:'a'}); await host.tool('check_login',{id:'a'});
  const receive=async (h,id) => {
    const state=h.manager.bot('a');
    const event=h.manager.ingest(state,state.generation,{message_id:id,message_type:1,from_user_id:'peer',context_token:'context',item_list:[{type:1,text_item:{text:'hello'}}]},false);
    h.manager.notifyInbound(await h.manager.prepareInbound(event));await h.drainEvents();return event;
  };
  const event=await receive(host,900);
  assert.equal((await host.ui('save_bot_route',{id:'a',mode:'companion'})).code,'ROUTE_BUSY');
  assert.equal(host.dispatches[0].target.kind,'project');assert.equal(host.guideDispatches.length,0);
  assert.equal((await host.tool('remember_wechat',{text:'prefers tea',session_context:{session_id:'foreign'}})).ok,false);
  assert.equal((await host.tool('remember_wechat',{text:'prefers tea',session_context:{session_id:'session-a'}})).ok,true);
  assert.equal(JSON.parse(shared.memoryFiles['bot-memory-a.json']).text,'prefers tea');
  assert.equal((await host.tool('send_to_wechat',{id:'a',text:'bad',session_context:{session_id:'session-a'}})).ok,false);
  assert.equal((await host.tool('reply_to_wechat',{text:'answer',session_context:{session_id:'session-a'}})).ok,true);
  host.manager.close();host=makeHost(shared);
  try {
    await host.tool('list_bindings');const current=await receive(host,901);assert.equal(host.dispatches[0].context,undefined); assert.equal((await host.tool('read_wechat_memory',{session_context:{session_id:'session-a'}})).result.text,'prefers tea');
    assert.equal((await host.ui('clear_memory',{id:'a'})).ok,true);
    const late=await host.tool('remember_wechat',{request_id:current.requestId,text:'restore old memory',session_context:{session_id:'session-a'}});
    assert.equal(late.errorCode,'MEMORY_CLEARED');assert.equal(JSON.parse(shared.memoryFiles['bot-memory-a.json']).text,'');
  }
  finally {host.manager.close();}
});
function makeHost(shared) {
  if (!shared.legacyGuides && !shared.config.bindingGuides) shared.config.bindingGuides = shared.config.bots.filter(bot => bot.companionId).map(bot =>
    ({ botId: bot.id, companionId: bot.companionId, key: `wx-guide-fixture-${bot.id}`, state: 'ready', sessionId: 'session-a' }));
  const cancelledKeys = new Set(), failedKeys = new Set(), activeCalls = new Set();
  const handlers = [], results = [], dispatches = [], guideDispatches = [], deliveries = [], notifications = [], timers = [], receiptQueries = [], channels = [], nodeRequests = [], toasts = [], badges = []; let qrCalls = 0, sequence = 0;
  const manager = new BotManager({ clientFactory: opts => ({
    begin: async () => { qrCalls++; return { qrcode: `test-${sequence++}`, qrcode_img_content: 'https://ilinkai.weixin.qq.com/scan' }; },
    pollQr: async () => ({ status: 'confirmed', bot_token: 'private-token-test', ilink_bot_id: 'wx-test', ilink_user_id: 'owner-test', baseurl: 'https://ilinkai.weixin.qq.com' }),
    lifecycle: async () => ({}), updates: (_cursor, signal) => new Promise(resolve => signal.addEventListener('abort', () => resolve({ msgs: [] }), { once: true })),
    downloadImage: async () => ({ base64: shared.imageBase64, name: 'wechat-image.png' }),
    uploadImage: async (peerId, bytes) => { deliveries.push({ kind: 'upload', peerId, base64: bytes.toString('base64') }); return { media: { encrypt_query_param: 'private-image-query' } }; },
    send: async req => deliveries.push({ kind: 'text', ...req }), sendImage: async req => deliveries.push({ kind: 'image', ...req }),
  }), encodeQr: async () => Buffer.from('png'), notify: (method, params) => {
    assert.ok(Buffer.byteLength(JSON.stringify({ jsonrpc: '2.0', method, params })) <= 1024 * 1024, 'Host stdout line limit');
    for (const handler of handlers) notifications.push(handler({ type: 'event', name: 'node-notification', method, params }));
  }, checkpoint: async () => {
    for (const handler of handlers) await handler({ type: 'event', name: 'node-notification', method: 'wechat/state-changed', params: { checkpointId: 'test-checkpoint', instanceId: manager.instanceId } });
  } });
  const fetchImpl = async (path, init) => {
    if (path === '/kv') {
      if (!init) return new Response(JSON.stringify(shared.config));
      if (shared.failConfigWrite) return new Response(null, { status: 500 });
      shared.config = JSON.parse(init.body); return new Response(null, { status: 204 });
    }
    if (path === '/secrets') return new Response(JSON.stringify([{ key: 'wechat_vault_key', saved: !!shared.key }]));
    if (path === '/secrets/wechat_vault_key' && init?.method === 'PUT') { shared.key = JSON.parse(init.body).value; return new Response(null, { status: 204 }); }
    if (path.startsWith('/media/')) {
      shared.mediaReads = (shared.mediaReads ?? 0) + 1;
      const data = shared.grants?.[path]; return data ? new Response(Buffer.from(data, 'base64')) : new Response(null, { status: 404 });
    }
    throw new Error('Unexpected simulated Host URL');
  };
  const cindy = {
    pickModel: async options => { shared.pickerOptions = options; return { ok:false,errorCode:'CANCELLED' }; },
    workspace: async options => { shared.workspaceOptions = options; return shared.workspaceResult ?? {ok:true,sessionId:'workspace-task'}; },
    onHostMessage: handler => handlers.push(handler), send: async msg => {
      if (msg.type === 'notify') { toasts.push(msg); return shared.notifyResults?.shift() ?? { ok: true }; }
      if (msg.type === 'badge') { badges.push(msg); return { ok: true }; }
      if (shared.pipeHandler && (msg.type === 'tasks-request' || msg.type === 'targets-request'))
        return shared.pipeHandler(msg);
      results.push(msg); return {};
    },
    tasks: Object.freeze({ capabilities: async () => ({ createPermissionMode: true, messageContext: shared.messageContext ?? true, messageAttachments: { kinds: ['image'] },
      hiddenTasks: shared.quietSupported === true, imProjects: shared.quietSupported === true, imProjectOverrides: shared.quietSupported === true,
      ...(shared.taskOperations ? { operations: shared.taskOperations } : {}) }),
      imProjects: async () => ({ projects: [{ id: 'C:/project', directory: 'C:/project' }] }),
      confirmImPermission: async request => { shared.imPermissionRequest = request; return shared.imPermissionResult ?? { granted: true }; },
      ...(shared.taskApi ?? {}),
      ...(shared.hostTasks ? {
        get: async ({ taskId }) => {
          const item = shared.hostTasks.get(taskId);
          if (!item) throw Object.assign(new Error('not found'), { code: 'TASK_NOT_FOUND' });
          return { ...item };
        },
        archive: async ({ taskId }) => {
          shared.taskOps ??= []; shared.taskOps.push(['archive', taskId]);
          const item = shared.hostTasks.get(taskId);
          if (!item) throw Object.assign(new Error('not found'), { code: 'TASK_NOT_FOUND' });
          item.status = 'archived'; return { ...item };
        },
        setHidden: async ({ taskId, hidden }) => {
          shared.taskOps ??= []; shared.taskOps.push(['setHidden', taskId, hidden]);
          const item = shared.hostTasks.get(taskId);
          if (!item) throw Object.assign(new Error('not found'), { code: 'TASK_NOT_FOUND' });
          item.hidden = hidden; return { ...item };
        },
      } : {}) }),
    companions: { reply: () => { throw new Error('Must not read companion replies'); }, history: () => { throw new Error('Must not read companion history'); } },
    targets: Object.freeze({ capabilities: async () => ({ delegation: { execution: true, receiptQuery: shared.receiptQuery ?? true, settled: shared.receiptQuery ?? true } }),
      resolve: async ({ target }) => target, list: async ({targetKind}) => ({ targets: targetKind === 'task' ? [{id:'workspace-task',detail:'C:/picked-project'}] : [{ id: 'buddy-a', label: 'A' }] }),
      send: async req => { (req.requestKey.startsWith('wx-guide-') ? guideDispatches : dispatches).push(req);
        if (!req.requestKey.startsWith('wx-guide-') && shared.failDispatchCount > 0) { shared.failDispatchCount--; failedKeys.add(req.requestKey); throw Object.assign(new Error('host not ready'), { code: 'HOST_NOT_READY' }); }
        return { accepted: true, taskId: 'session-a', executionId: `execution-${req.requestKey}` }; },
      cancel: async ({ requestKey }) => { cancelledKeys.add(requestKey); return { cancelled: true, settled: true }; },
      get: async ({ requestKey }) => { if (requestKey.startsWith('wx-guide-')) return { found: true, requestKey, taskId: 'session-a',
        target: { kind: 'bot', id: guideDispatches.find(req => req.requestKey === requestKey)?.target.id ?? 'buddy-a' },
        settled: shared.guideSettled !== false, result: { outcome: shared.guideOutcome ?? 'completed' } };
        receiptQueries.push(requestKey);
        if (shared.pendingFailedReceipts && failedKeys.has(requestKey)) return { found: true, requestKey, taskId: 'session-a',
          target: { kind: 'bot', id: 'buddy-a' }, status: cancelledKeys.has(requestKey) ? 'cancelled' : 'pending', settled: cancelledKeys.has(requestKey) };
        return { found: true, requestKey, taskId: 'session-a', executionId: `execution-${requestKey}`,
        target: { kind: 'bot', id: 'buddy-a' }, status: 'accepted', settled: shared.settled === true,
        result: Object.hasOwn(shared, 'terminalResult') ? shared.terminalResult : { outcome: 'completed', outputMessageId: 'desktop-output' } }; } }),
    fs: async req => {
      if (req.path === 'project-sessions-v1.json') {
        if (req.op === 'read') return shared.projectSessionsFile ? { ok: true, content: shared.projectSessionsFile } : { ok: false, errorCode: 'NOT_FOUND' };
        if (req.op === 'write') { shared.projectSessionsFile = req.content; return { ok: true }; }
      }
      if (req.path.startsWith('bot-memory-')) {
        shared.memoryFiles ??= {};
        if (req.op === 'read') return shared.memoryFiles[req.path] ? {ok:true,content:shared.memoryFiles[req.path]} : {ok:false,errorCode:'NOT_FOUND'};
        if (req.op === 'write') { shared.memoryFiles[req.path]=req.content;return {ok:true}; }
      }
      if (req.op === 'read') return shared.file ? { ok: true, content: shared.file } : { ok: false, errorCode: 'NOT_FOUND' };
      if (req.op === 'delete' && shared.failDelete) return { ok: false, message: 'test deletion failed' };
      if (req.op === 'write') shared.file = req.content; if (req.op === 'delete') shared.file = null; return { ok: true };
    },
    node: { request: async request => {
      const { method, params, timeoutMs, maxTotalMs, callId, cancelWithCall } = request;
      nodeRequests.push(request);
      if (cancelWithCall === true && (typeof callId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(callId) || !activeCalls.has(callId)))
        return { ok: false, errorCode: 'INVALID_REQUEST', message: 'callId must identify the current tool call' };
      if (shared.nodeStartupFailure) throw Object.assign(new Error('Node工作进程启动超时'), { code: 'NODE_START_TIMEOUT' });
      assert.ok(Buffer.byteLength(JSON.stringify(params)) <= 256 * 1024, 'Host params size limit');
      assert.ok(timeoutMs >= 1000 && timeoutMs <= 120000, 'Host timeout range');
      if (maxTotalMs) assert.ok(maxTotalMs >= timeoutMs && maxTotalMs <= 900000, 'Host total timeout range');
      try { let result;
        switch (method) {
          case 'configure': result = manager.configure(params.bots); break;
          case 'status': result = manager.status(); break;
          case 'state/load': result = manager.load(params.envelope, shared.key); break;
          case 'state/initialize': result = manager.initializeEmpty(); break;
          case 'state/seal': result = manager.seal(shared.key); break;
          case 'state/saved': result = manager.saved(); break;
          case 'state/ack': result = {}; break;
          case 'disconnect': result = manager.disconnect(params.id); break;
          case 'disconnect/prepare': result = manager.prepareDisconnect(params.id); break;
          case 'disconnect/rollback': result = manager.rollbackDisconnect(params.id); break;
          case 'auth/cancel': result = manager.cancelAuth(params.id); break;
          case 'reject': result = manager.reject(params.requestId, params.code); break;
          case 'reply': result = await manager.reply(params); break;
          case 'send/prepare': result = manager.prepareSend(params); break;
          case 'reply/images/begin': result = manager.stageBegin(params); break;
          case 'reply/images/chunk': result = manager.stageChunk(params); break;
          case 'reply/images/clear': manager.clearStaged(manager.stagedEntry(params)); result = { cleared: true }; break;
          case 'auth/begin': result = await manager.beginAuth(params.id); break;
          case 'auth/check': result = await manager.checkAuth(params.id); break;
          default: throw new Error('Unexpected simulated Node method');
        }
        return { ok: true, result };
      } catch (error) { return { ok: false, errorCode: 'NODE_WORKER_ERROR', message: error.message, data: { code: error.code } }; }
    } },
  };
  runInNewContext(code(), { cindy, fetch: fetchImpl, crypto: webcrypto, btoa, AbortSignal,
    BroadcastChannel: class { constructor() { channels.push(this); } postMessage(message) { this.last = message; } }, Uint8Array, console,
    // Browser timers reject an arbitrary receiver, unlike Node timers or arrow mocks.
    setTimeout(callback, delay) {
      if (this?.cindy !== cindy) throw new TypeError('Illegal invocation');
      const timer = { callback, delay }; timers.push(timer); return timer;
    },
    clearTimeout(timer) {
      if (this?.cindy !== cindy) throw new TypeError('Illegal invocation');
      const index = timers.indexOf(timer); if (index !== -1) timers.splice(index, 1);
    } });
  return { manager, dispatches, guideDispatches, deliveries, receiptQueries, timers, nodeRequests, toasts, badges,
    tickReceipt: async () => { const timer = timers.shift(); assert.ok(timer); await timer.callback(); },
    hostMessage: async msg => { for (const handler of handlers) await handler(msg); },
    drainEvents: async () => { await Promise.all(notifications.splice(0)); }, event: async (method, params) => { for (const handler of handlers) await handler({ type: 'event', name: 'node-notification', method, params }); },
    get qrCalls() { return qrCalls; }, ui: async (action, args = {}, mobilePageId) => {
      const id = webcrypto.randomUUID(); await channels[0].onmessage({ data: { type: 'ui-request', id, action, args, ...(mobilePageId ? {mobilePageId} : {}) } });
      assert.equal(channels[0].last.id, id); return channels[0].last;
    }, tool: async (tool, args = {}) => {
    const callId = `call-${sequence++}`; activeCalls.add(callId);
    try { for (const handler of handlers) await handler({ type: 'tool-call', tool, args, callId }); }
    finally { activeCalls.delete(callId); }
    const response = results.find(result => result.callId === callId); assert.ok(response, 'tool receipt exists'); return response;
  } };
}
const binding = { id: 'a', name: 'A', companionId: 'buddy-a', enabled: false };

test('packaged main proactively sends without a current request, including after encrypted restart', async t => {
  const shared = { config: { bots: [binding] }, key: null, file: null };
  const first = makeHost(shared); t.after(() => first.manager.close());
  await first.tool('list_bindings');
  await first.tool('begin_login', { id: 'a' }); await first.tool('check_login', { id: 'a' });
  await first.tool('upsert_binding', { id: 'a', name: 'A', companion_id: 'buddy-a', enabled: true });
  const state = first.manager.bot('a');
  first.manager.ingest(state, state.generation, { message_id: 700, message_type: 1, from_user_id: 'wechat-peer', context_token: 'private-proactive-context',
    item_list: [{ type: 1, text_item: { text: 'hello' } }] });
  await first.drainEvents();
  const session_context = { session_id: 'session-a' };
  assert.equal((await first.tool('reply_to_wechat', { text: 'answer', session_context })).ok, true);
  await first.event('wechat/state-changed', { checkpointId: 'save-peers', instanceId: first.manager.instanceId });
  assert.equal((await first.tool('reply_to_wechat', { text: 'no current', session_context })).errorCode, 'NO_CURRENT_REQUEST');
  const sent = await first.tool('send_to_wechat', { text: 'notification', session_context });
  assert.equal(sent.ok, true); assert.equal(sent.result.peerId, 'wechat-peer');
  assert.equal(first.deliveries.at(-1).contextToken, 'private-proactive-context');
  first.manager.close();
  const second = makeHost(shared); t.after(() => second.manager.close());
  // No status refresh or new inbound message is needed to rebind the host session.
  const restored = await second.tool('send_to_wechat', { text: 'after restart', session_context });
  assert.equal(restored.ok, true, JSON.stringify(restored));
  assert.equal(second.dispatches.length, 0); assert.equal(second.guideDispatches.length, 0);
  assert.equal(second.deliveries[0].peerId, 'wechat-peer');
  assert.equal(second.deliveries[0].contextToken, 'private-proactive-context');
  assert.equal(shared.file.includes('private-proactive-context'), false);
});

test('packaged main reports both pending retry stages, preserves Node input and cancels retry on worker stop', async t => {
  for (const stop of [false, true]) {
    const shared = { config: { bots: [{ ...binding, enabled: true }] }, key: null, file: null, receiptQuery: false, failDispatchCount: 2 };
    const host = makeHost(shared); t.after(() => host.manager.close());
    await host.tool('list_bindings'); await host.tool('begin_login', { id: 'a' }); await host.tool('check_login', { id: 'a' });
    const state = host.manager.bot('a');
    const event = host.manager.ingest(state, state.generation, { message_id: 500, message_type: 1, from_user_id: 'wechat-peer', context_token: 'private-context',
      item_list: [{ type: 1, text_item: { text: '重试时保留原文' } }] }, false);
    host.manager.notifyInbound(await host.manager.prepareInbound(event)); await host.drainEvents();
    const first = (await host.ui('list_bindings')).result;
    assert.equal(first.dispatchRetries[0].attempt, 1); assert.equal(host.timers[0].delay, 180000);
    assert.ok(renderSettings(first).error.includes('第 1/2 次')); assert.equal(state.stats.rejected, 0);
    assert.equal(host.manager.requests.get(event.requestId).state, 'pending');
    if (stop) {
      const timer = host.timers[0]; await host.hostMessage({ type: 'event', name: 'node-status', state: 'stopped' });
      assert.equal(host.timers.length, 0); await timer.callback(); assert.equal(host.dispatches.length, 1);
    } else {
      await host.tickReceipt(); const second = (await host.ui('list_bindings')).result;
      assert.equal(second.dispatchRetries[0].attempt, 2); assert.equal(host.timers[0].delay, 600000);
      assert.ok(renderSettings(second).error.includes('第 2/2 次')); await host.tickReceipt();
      assert.equal(host.dispatches.length, 3);
      assert.ok(host.dispatches.every(req => req.text === '重试时保留原文' && req.requestKey === `wx-${event.requestId}`));
      assert.equal((await host.ui('list_bindings')).result.dispatchRetries.length, 0);
      const reply = await host.tool('reply_to_wechat', { text: '仅本次回答', session_context: { session_id: 'session-a' } });
      assert.equal(reply.ok, true); assert.equal(state.stats.delivered, 1); assert.equal(state.stats.rejected, 0);
      assert.equal(host.deliveries[0].peerId, 'wechat-peer'); assert.equal(host.timers.length, 0);
    }
  }
});

function mountSettings(snapshot, send) {
  class Element {
    constructor(tag, text = '') { this.tag = tag; this.textContent = text; this.children = []; this.dataset = {}; this.value = ''; }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = children; }
    querySelectorAll(tag) { return this.children.flatMap(child => [child, ...child.querySelectorAll(tag)]).filter(child => child.tag === tag); }
    querySelector(selector) { return selector === 'input:checked' ? this.querySelectorAll('input').find(input => input.checked) : null; }
    removeAttribute() {}
    setAttribute() {}
    focus() { this.focused = true; }
    scrollIntoView() {}
  }
  const nodes = new Map();
  const document = {
    getElementById: id => { if (!nodes.has(id)) nodes.set(id, new Element('div')); return nodes.get(id); },
    createElement: tag => new Element(tag), createTextNode: text => new Element('#text', text),
    querySelectorAll: tag => [...nodes.values()].flatMap(node => [node, ...node.querySelectorAll(tag)]).filter(node => node.tag === tag),
  };
  const script = readFileSync('wechat-companion/settings.js', 'utf8') + '\nview = snapshot; render();';
  runInNewContext(script, { snapshot, document, window: { addEventListener() {} }, crypto: webcrypto,
    BroadcastChannel: class {
      postMessage({ id, action, args }) {
        if (!send) return;
        Promise.resolve(send(action, args)).then(response => this.onmessage({ data: { type: 'ui-response', id, ...response } }));
      }
    }, fetch: async () => {}, setTimeout() {}, clearTimeout() {}, setInterval() {}, clearInterval() {} });
  return nodes;
}
function renderSettings(snapshot) {
  const card = mountSettings(snapshot).get('bots').children[0];
  return { error: card.querySelectorAll('p').find(node => node.className === 'bot-error')?.textContent,
    status: card.querySelectorAll('span').find(node => node.className === 'status-pill')?.textContent };
}
test('settings renames, cancels, and retries a failed save without prompt or partner selection', async () => {
  const config = { bots: [{ id: 'a', name: '旧名称', companionId: 'project-a', enabled: true, mode: 'project' }] };
  const snapshot = { config, runtime: { bots: [] }, companions: [] };
  const renameCalls = [];
  const nodes = mountSettings(snapshot, (action, args) => {
    if (action === 'list_bindings') return { ok: true, result: snapshot };
    if (action === 'list_projects') return { ok: true, result: { targets: [] } };
    assert.equal(action, 'rename_bot'); renameCalls.push({ ...args });
    if (renameCalls.length === 1) return { ok: false, message: '无法保存' };
    return { ok: true, result: { config: { bots: [{ ...config.bots[0], name: args.name }] } } };
  });
  await new Promise(resolve => setImmediate(resolve));
  const openRename = () => nodes.get('bots').querySelectorAll('button').find(button => button.textContent === '修改名称').onclick();
  const input = nodes.get('binding-name'), save = nodes.get('save-binding'), submit = () => nodes.get('binding-form').onsubmit({ preventDefault() {} });
  await openRename();
  assert.equal(input.value, '旧名称'); assert.equal(input.focused, true); assert.equal(nodes.get('editor').hidden, false);
  assert.equal(nodes.get('binding-partner').hidden, true); assert.equal(nodes.get('partners').children.length, 0);
  assert.equal(save.disabled, false);
  input.value = '   '; input.oninput(); assert.equal(save.disabled, true);
  await nodes.get('close-editor').onclick();
  assert.equal(nodes.get('editor').hidden, true); assert.equal(renameCalls.length, 0);
  await openRename(); assert.equal(input.value, '旧名称');
  input.value = '  新名称  '; input.oninput(); assert.equal(save.disabled, false);
  await submit();
  assert.equal(nodes.get('editor').hidden, false); assert.equal(input.value, '  新名称  ');
  assert.equal(nodes.get('notice').textContent, '无法保存');
  await submit();
  assert.deepEqual(renameCalls, [{ id: 'a', name: '新名称' }, { id: 'a', name: '新名称' }]);
  assert.equal(nodes.get('editor').hidden, true);
  assert.equal(nodes.get('bots').querySelectorAll('h2')[0].textContent, '新名称');
});
test('UI adds an unpaired Bot, saves QR login, then starts chatting without another QR after restart', async () => {
  const shared = { config: { bots: [] }, key: null, file: null };
  const first = makeHost(shared);
  const added = await first.ui('add_bot'); assert.equal(added.ok, true);
  const id = added.result.addedBotId;
  assert.equal(shared.config.bots[0].companionId, ''); assert.equal(shared.config.bots[0].enabled, false);
  assert.equal((await first.ui('begin_login', { id })).ok, true);
  const login = await first.ui('check_login', { id }); assert.equal(login.ok, true); assert.equal(login.result.status, 'paused');
  assert.ok(shared.file); assert.equal(first.dispatches.length, 0); first.manager.close();
  const second = makeHost(shared), resumed = await second.ui('list_bindings');
  assert.equal(resumed.result.runtime.bots[0].connected, true); assert.equal(second.qrCalls, 0);
  const ready = await second.ui('upsert_binding', { id, name: '家人的助理', companion_id: 'buddy-a', enabled: true });
  assert.equal(ready.ok, true); assert.equal(ready.result.runtime.bots[0].status, 'connected');
  assert.equal(shared.config.bots[0].companionId, 'buddy-a'); assert.equal(second.qrCalls, 0); second.manager.close();
  const third = makeHost(shared), restored = await third.ui('list_bindings');
  assert.equal(restored.result.runtime.bots[0].status, 'connected'); assert.equal(third.qrCalls, 0);
  const state = third.manager.bot(id);
  third.manager.ingest(state, state.generation, { message_id: 1, message_type: 1, from_user_id: 'family', context_token: 'private-context', item_list: [{ type: 1, text_item: { text: '你好' } }] });
  await third.drainEvents(); assert.equal(third.dispatches[0].target.id, 'buddy-a'); third.manager.close();
});
test('settings QR operations use independent Node requests while tool calls bind their own lifetime', async t => {
  const shared = { config: { bots: [] }, key: null, file: null }, host = makeHost(shared);
  t.after(() => host.manager.close());
  const added = await host.ui('add_bot'); assert.equal(added.ok, true);
  const id = added.result.addedBotId;
  assert.equal((await host.ui('begin_login', { id }, 'mobile-page')).ok, true);
  assert.equal((await host.ui('cancel_login', { id }, 'mobile-page')).ok, true);
  assert.equal((await host.ui('begin_login', { id })).ok, true);
  assert.equal((await host.ui('check_login', { id })).ok, true);
  assert.equal((await host.ui('disconnect_bot', { id })).ok, true);
  const uiRequests = host.nodeRequests.filter(req => ['auth/begin', 'auth/check', 'auth/cancel', 'disconnect/prepare', 'disconnect'].includes(req.method));
  assert.ok(uiRequests.length >= 6);
  for (const req of uiRequests) {
    assert.equal(Object.hasOwn(req, 'callId'), false);
    assert.equal(Object.hasOwn(req, 'cancelWithCall'), false);
  }
  const start = host.nodeRequests.length;
  assert.equal((await host.tool('begin_login', { id })).ok, true);
  assert.equal((await host.tool('cancel_login', { id })).ok, true);
  const toolRequests = host.nodeRequests.slice(start).filter(req => ['auth/begin', 'auth/cancel'].includes(req.method));
  assert.equal(toolRequests.length, 2);
  for (const req of toolRequests) { assert.match(req.callId, /^call-/); assert.equal(req.cancelWithCall, true); }
});
test('UI creates distinct drafts and names, and cancels one without removing another Bot', async () => {
  const shared = { config: { bots: [] }, key: null, file: null }, host = makeHost(shared);
  const first = await host.ui('add_bot'), second = await host.ui('add_bot');
  assert.equal(second.ok, true); assert.notEqual(first.result.addedBotId, second.result.addedBotId);
  assert.deepEqual(shared.config.bots.map(bot => bot.name), ['微信 Bot 1', '微信 Bot 2']);
  await host.ui('begin_login', { id: first.result.addedBotId });
  await host.ui('cancel_login', { id: first.result.addedBotId });
  const removed = await host.ui('delete_binding', { id: first.result.addedBotId }); assert.equal(removed.ok, true);
  assert.equal(shared.config.bots.length, 1); assert.equal(shared.config.bots[0].id, second.result.addedBotId); host.manager.close();
});
test('packaged main follows Host vault/fs/Node contracts and restores login across fresh runtimes', async () => {
  const shared = { config: { bots: [binding] }, key: null, file: null };
  const first = makeHost(shared); assert.equal((await first.tool('list_bindings')).ok, true);
  assert.equal((await first.tool('begin_login', { id: 'a' })).ok, true);
  const login = await first.tool('check_login', { id: 'a' }); assert.equal(login.ok, true);
  assert.equal(login.result.connected, true); assert.ok(shared.file); assert.ok(shared.key);
  assert.equal(shared.file.includes('private-token-test'), false); assert.equal(JSON.stringify(login).includes('private-token-test'), false);
  first.manager.close();
  const second = makeHost(shared), restored = await second.tool('list_bindings');
  assert.equal(restored.ok, true); assert.equal(restored.result.runtime.bots[0].connected, true);
  assert.equal(restored.result.runtime.credentialStorage, 'sealed'); assert.equal(second.qrCalls, 0);
  const disconnected = await second.tool('disconnect_bot', { id: 'a' }); assert.equal(disconnected.ok, true); assert.equal(shared.file, null); second.manager.close();
});

test('packaged main uses bounded chunks for 5 MiB incoming/outgoing image bytes and enforces Host RPC limits', async () => {
  const imageBytes = Buffer.alloc(5 * 1024 * 1024); Buffer.from([137,80,78,71,13,10,26,10]).copy(imageBytes);
  const imageBase64 = imageBytes.toString('base64'), hash = 'a'.repeat(64);
  const shared = { config: { bots: [{ ...binding, enabled: true }] }, key: null, file: null, imageBase64, grants: { [`/media/${hash}.png`]: imageBase64 } };
  const host = makeHost(shared); await host.tool('list_bindings'); await host.tool('begin_login', { id: 'a' }); await host.tool('check_login', { id: 'a' });
  const state = host.manager.bot('a');
  const event = host.manager.ingest(state, state.generation, { message_id: 10, message_type: 1, from_user_id: 'original-peer', context_token: 'private-context',
    item_list: [{ type: 2, image_item: { media: { encrypt_query_param: 'private-download-query' }, aeskey: 'a'.repeat(32) } }] }, false);
  host.manager.notifyInbound(await host.manager.prepareInbound(event)); await host.drainEvents();
  assert.equal(host.dispatches.length, 1); assert.equal(host.dispatches[0].target.id, 'buddy-a'); assert.equal(host.dispatches[0].attachments[0].base64, imageBase64);
  assert.equal(JSON.stringify(host.dispatches).includes('private-download-query'), false);
  const args = { request_id: event.requestId, attachments: [hash], session_context: { session_id: 'wrong' } };
  const wrong = await host.tool('reply_to_wechat', args); assert.equal(wrong.ok, false); assert.equal(wrong.errorCode, 'WRONG_COMPANION'); assert.equal(shared.mediaReads ?? 0, 0);
  args.session_context.session_id = 'session-a';
  const reply = await host.tool('reply_to_wechat', args); assert.equal(reply.ok, true); assert.equal(reply.result.images, 1);
  await host.tool('reply_to_wechat', args);
  assert.equal(host.deliveries.filter(item => item.kind === 'image').length, 1); assert.equal(shared.mediaReads, 1);
  const image = host.deliveries.find(item => item.kind === 'image'); assert.equal(image.peerId, 'original-peer'); assert.equal(image.contextToken, 'private-context');
  assert.equal(JSON.stringify(reply).includes('private-context'), false); host.manager.close();
});
test('packaged main keeps configuration usable if saved login is corrupt', async () => {
  const shared = { config: { bots: [binding] }, key: Buffer.alloc(32, 7).toString('base64'), file: '{"invalid":true}' };
  const host = makeHost(shared), result = await host.tool('list_bindings');
  assert.equal(result.ok, true); assert.equal(result.result.recoveryError.code, 'STATE_CORRUPT');
  const removed = await host.tool('delete_binding', { id: 'a' }); assert.equal(removed.ok, true); assert.equal(shared.file, null); host.manager.close();
});
test('updating an existing binding without enabled keeps its activation', async () => {
  const shared = { config: { bots: [{ ...binding, enabled: true }] }, key: null, file: null };
  const host = makeHost(shared), result = await host.tool('upsert_binding', { id: 'a', name: 'Renamed', companion_id: 'buddy-a' });
  assert.equal(result.ok, true); assert.equal(shared.config.bots[0].enabled, true); host.manager.close();
});
test('failed durable disconnect rolls back immediately and clearly preserves the original login', async () => {
  const shared = { config: { bots: [binding] }, key: null, file: null };
  const host = makeHost(shared); await host.tool('begin_login', { id: 'a' }); await host.tool('check_login', { id: 'a' });
  const saved = shared.file; shared.failDelete = true;
  const result = await host.tool('disconnect_bot', { id: 'a' });
  assert.equal(result.ok, false); assert.equal(result.errorCode, 'PERSISTENCE_FAILED');
  assert.match(result.message, /断开未完成.*当前连接仍保留.*保存文件可能受损.*检查登录状态/);
  assert.equal(host.manager.status().bots[0].connected, true); assert.equal(shared.file, saved); host.manager.close();
  const restarted = makeHost(shared); assert.equal((await restarted.tool('list_bindings')).result.runtime.bots[0].connected, true); restarted.manager.close();
});
test('starting and cancelling a replacement QR preserves the old saved login', async () => {
  const shared = { config: { bots: [binding] }, key: null, file: null };
  const host = makeHost(shared); await host.tool('begin_login', { id: 'a' }); await host.tool('check_login', { id: 'a' });
  const saved = shared.file; await host.tool('begin_login', { id: 'a' });
  assert.equal(shared.file, saved); assert.equal(host.manager.status().bots[0].connected, true);
  assert.equal((await host.tool('cancel_login', { id: 'a' })).ok, true);
  assert.equal(shared.file, saved); assert.equal(host.manager.status().bots[0].connected, true); host.manager.close();
});
test('config edits remain successful with a recovery warning when saved login is corrupt', async () => {
  const shared = { config: { bots: [binding] }, key: Buffer.alloc(32, 4).toString('base64'), file: '{"invalid":true}' };
  const host = makeHost(shared); const result = await host.tool('upsert_binding', { id: 'a', name: 'Edited', companion_id: 'buddy-a', enabled: false });
  assert.equal(result.ok, true); assert.equal(result.result.recoveryError.code, 'STATE_CORRUPT');
  assert.equal(shared.config.bots[0].name, 'Edited'); host.manager.close();
});
test('late events from another Node instance cannot dispatch or overwrite saved data', async () => {
  const shared = { config: { bots: [{ ...binding, enabled: true }] }, key: null, file: null };
  const host = makeHost(shared); await host.tool('list_bindings');
  await host.event('wechat/inbound', { instanceId: 'old-instance', requestId: 'late', botConfigId: 'a', generation: 1, text: 'must not dispatch' });
  await host.event('wechat/state-changed', { instanceId: 'old-instance', checkpointId: 'old-checkpoint' });
  assert.equal(host.dispatches.length, 0); assert.equal(shared.file, null); host.manager.close();
});

test('packaged main polls and clears browser timers while replying to consecutive WeChat requests', async () => {
  const shared = { config: { bots: [{ ...binding, enabled: true }] }, key: null, file: null };
  const host = makeHost(shared);
  try {
    await host.tool('list_bindings'); await host.tool('begin_login', { id: 'a' }); await host.tool('check_login', { id: 'a' });
    const state = host.manager.bot('a');
    for (const messageId of [201, 202]) {
      const event = host.manager.ingest(state, state.generation, { message_id: messageId, message_type: 1, from_user_id: 'wechat-peer', context_token: 'private-context',
        item_list: [{ type: 1, text_item: { text: 'hi' } }] }, false);
      host.manager.notifyInbound(await host.manager.prepareInbound(event)); await host.drainEvents();
      assert.equal(host.dispatches.length, messageId - 200);
      assert.equal(host.timers.length, 1, 'accepted input keeps its completion poll');
      assert.equal(state.stats.rejected, 0);
      await host.tickReceipt();
      assert.equal(host.receiptQueries.at(-1), `wx-${event.requestId}`);
      assert.equal(host.timers.length, 1, 'unfinished input schedules the next poll');
      const args = { request_id: event.requestId, text: `reply-${messageId}`, session_context: { session_id: 'session-a' } };
      assert.equal((await host.tool('reply_to_wechat', args)).ok, true);
      assert.equal(host.timers.length, 0, 'reply cancels its completion poll');
      assert.equal((await host.tool('reply_to_wechat', args)).ok, true);
      assert.equal(state.stats.delivered, messageId - 200);
      assert.equal(state.stats.rejected, 0);
    }
    assert.equal(host.deliveries.length, 2, 'repeated replies are not sent again');
    assert.ok(host.deliveries.every(item => item.peerId === 'wechat-peer'));
  } finally { host.manager.close(); }
});

test('packaged main forwards pure text, closes settled input and never mirrors desktop output to WeChat', async () => {
  const shared = { config: { bots: [{ ...binding, enabled: true }] }, key: null, file: null };
  const host = makeHost(shared); await host.tool('list_bindings'); await host.tool('begin_login', { id: 'a' }); await host.tool('check_login', { id: 'a' });
  const state = host.manager.bot('a');
  const event = host.manager.ingest(state, state.generation, { message_id: 101, message_type: 1, from_user_id: 'wechat-peer', context_token: 'private-context',
    item_list: [{ type: 1, text_item: { text: '微信原文' } }] }, false);
  host.manager.notifyInbound(await host.manager.prepareInbound(event));
  await host.drainEvents();
  assert.equal(host.dispatches[0].text, '微信原文'); assert.equal('context' in host.dispatches[0], false);
  const wrong = await host.tool('reply_to_wechat', { request_id: event.requestId, text: 'wrong', session_context: { session_id: 'desktop-other' } });
  assert.equal(wrong.errorCode, 'WRONG_COMPANION');
  await host.hostMessage({ type: 'event', name: 'will-assistant-message', sessionId: 'session-a', text: 'private desktop answer' });
  await host.hostMessage({ type: 'event', name: 'did-turn-complete', sessionId: 'session-a', text: 'private desktop answer' });
  assert.equal(host.deliveries.length, 0);
  shared.settled = true; await host.tickReceipt();
  assert.deepEqual(host.receiptQueries, [`wx-${event.requestId}`]);
  assert.equal(host.manager.requests.get(event.requestId).state, 'rejected');
  const late = await host.tool('reply_to_wechat', { request_id: event.requestId, text: 'private desktop answer', session_context: { session_id: 'session-a' } });
  assert.equal(late.ok, false); assert.equal(late.errorCode, 'REQUEST_SETTLED');
  assert.equal(host.deliveries.length, 0); host.manager.close();
});

test('packaged main keeps pure text and explicit-ID compatibility without optional messageContext capability', async () => {
  const shared = { config: { bots: [{ ...binding, enabled: true }] }, key: null, file: null, messageContext: false, receiptQuery: false };
  const host = makeHost(shared); await host.tool('list_bindings'); await host.tool('begin_login', { id: 'a' }); await host.tool('check_login', { id: 'a' });
  const state = host.manager.bot('a');
  const event = host.manager.ingest(state, state.generation, { message_id: 102, message_type: 1, from_user_id: 'wechat-peer', context_token: 'private-context',
    item_list: [{ type: 1, text_item: { text: '旧宿主消息' } }] }, false);
  host.manager.notifyInbound(await host.manager.prepareInbound(event));
  await host.drainEvents();
  assert.equal('context' in host.dispatches[0], false); assert.equal(host.dispatches[0].text, '旧宿主消息');
  assert.equal(host.timers.length, 0);
  const args = { request_id: event.requestId, text: '仅本次回答', session_context: { session_id: 'session-a' } };
  assert.equal((await host.tool('reply_to_wechat', args)).ok, true); assert.equal((await host.tool('reply_to_wechat', args)).ok, true);
  assert.equal(host.deliveries.length, 1); assert.equal(host.deliveries[0].peerId, 'wechat-peer'); host.manager.close();
});

test('terminal request errors pass through Node status to Bot cards without presenting a connection or QR failure', async () => {
  const cases = [
    [{ outcome: 'completed' }, 'COMPLETED_WITHOUT_REPLY', '已完成处理'],
    [{ outcome: 'failed' }, 'FAILED_WITHOUT_REPLY', '处理失败'],
    [{ outcome: 'cancelled' }, 'CANCELLED_WITHOUT_REPLY', '处理已取消'],
    [{ outcome: 'interrupted' }, 'INTERRUPTED_WITHOUT_REPLY', '处理被中断'],
    [undefined, 'ENDED_WITHOUT_REPLY', '已结束本次处理'],
    [{ outcome: 'future-outcome' }, 'ENDED_WITHOUT_REPLY', '已结束本次处理'],
  ];
  for (const [terminalResult, code, expected] of cases) {
    const shared = { config: { bots: [{ ...binding, enabled: true }] }, key: null, file: null, terminalResult, settled: true };
    const host = makeHost(shared); await host.tool('list_bindings'); await host.tool('begin_login', { id: 'a' }); await host.tool('check_login', { id: 'a' });
    try {
      const state = host.manager.bot('a');
      const event = host.manager.ingest(state, state.generation, { message_id: 103, message_type: 1, from_user_id: 'wechat-peer', context_token: 'private-context',
        item_list: [{ type: 1, text_item: { text: '请求正文' } }] }, false);
      host.manager.notifyInbound(await host.manager.prepareInbound(event)); await host.drainEvents(); await host.tickReceipt();
      const snapshot = (await host.ui('list_bindings')).result, bot = snapshot.runtime.bots[0];
      assert.equal(bot.lastErrorCode, code); assert.equal(bot.status, 'connected'); assert.equal(bot.connected, true);
      assert.equal(bot.stats.rejected, 1); assert.equal(bot.stats.delivered, 0);
      const expectsWechatFailureNotice = ['FAILED_WITHOUT_REPLY', 'INTERRUPTED_WITHOUT_REPLY'].includes(code);
      assert.equal(host.deliveries.length, expectsWechatFailureNotice ? 1 : 0);
      if (expectsWechatFailureNotice) {
        assert.equal(host.deliveries[0].peerId, 'wechat-peer');
        assert.match(host.deliveries[0].text, /抱歉.*请稍后重试/);
        assert.doesNotMatch(host.deliveries[0].text, /private-context|请求正文/);
      }
      assert.equal(host.toasts.length, 1);
      assert.equal(host.badges.length, 1);
      assert.equal(host.badges[0].unread, true);
      const card = renderSettings(snapshot);
      assert.equal(card.status, '聊天中'); assert.ok(card.error.startsWith('最近微信请求：'));
      assert.ok(card.error.includes(expected)); assert.ok(card.error.includes('未回传答案'));
      assert.doesNotMatch(card.error, /连接异常|重新扫码/);
      if (code !== 'COMPLETED_WITHOUT_REPLY') assert.doesNotMatch(card.error, /已完成/);
      for (const errorCode of ['REQUEST_EXPIRED', 'REQUEST_SETTLED']) {
        bot.lastErrorCode = errorCode; const late = renderSettings(snapshot);
        assert.equal(late.status, '聊天中'); assert.ok(late.error.includes('最近微信请求：'));
        assert.doesNotMatch(late.error, /连接异常|重新扫码/);
      }
    } finally { host.manager.close(); }
  }
});

test('existing bindings get an explicit one-time guide; guide confirmation cannot send WeChat and restart does not resend it', async () => {
  const shared = { config: { bots: [{ ...binding, enabled: true }] }, legacyGuides: true, guideSettled: false, key: null, file: null };
  const host = makeHost(shared); const initial = await host.ui('list_bindings');
  assert.equal(initial.result.bindingGuides[0].state, 'required'); assert.equal(host.guideDispatches.length, 0);
  await host.tool('begin_login', { id: 'a' }); await host.tool('check_login', { id: 'a' });
  await host.ui('prepare_binding', { id: 'a' }); assert.equal(host.guideDispatches.length, 1);
  const confirmation = await host.tool('reply_to_wechat', { text: 'remembered', session_context: { session_id: 'session-a' } });
  assert.equal(confirmation.errorCode, 'NO_CURRENT_REQUEST'); assert.equal(host.deliveries.length, 0);
  await host.ui('upsert_binding', { id: 'a', name: 'Renamed', companion_id: 'buddy-a', enabled: true }); assert.equal(host.guideDispatches.length, 1);
  const firstState = host.manager.bot('a');
  const waiting = host.manager.ingest(firstState, firstState.generation, { message_id: 119, message_type: 1, from_user_id: 'wechat-peer', context_token: 'private-context',
    item_list: [{ type: 1, text_item: { text: '说明处理中收到的原文' } }] }, false);
  host.manager.notifyInbound(await host.manager.prepareInbound(waiting)); const draining = host.drainEvents();
  await new Promise(resolve => setImmediate(resolve)); assert.equal(host.dispatches.length, 0);
  shared.guideSettled = true; await host.tickReceipt(); await draining;
  assert.equal(host.dispatches[0].text, '说明处理中收到的原文'); assert.equal('context' in host.dispatches[0], false);
  assert.equal((await host.tool('reply_to_wechat', { text: '等待后的本次回答', session_context: { session_id: 'session-a' } })).ok, true);
  host.manager.close();
  const restarted = makeHost(shared); const restored = await restarted.ui('list_bindings');
  assert.equal(restored.result.bindingGuides[0].state, 'ready'); assert.equal(restarted.guideDispatches.length, 0);
  const state = restarted.manager.bot('a');
  const event = restarted.manager.ingest(state, state.generation, { message_id: 120, message_type: 1, from_user_id: 'wechat-peer', context_token: 'private-context',
    item_list: [{ type: 1, text_item: { text: '只显示用户原文' } }] }, false);
  restarted.manager.notifyInbound(await restarted.manager.prepareInbound(event)); await restarted.drainEvents();
  assert.equal(restarted.dispatches.length, 1); assert.equal(restarted.dispatches[0].text, '只显示用户原文');
  assert.equal('context' in restarted.dispatches[0], false);
  const answer = await restarted.tool('reply_to_wechat', { text: '仅本次回答', session_context: { session_id: 'session-a' } });
  assert.equal(answer.ok, true); assert.equal(restarted.deliveries[0].peerId, 'wechat-peer');
  assert.equal(restarted.deliveries.length, 1); restarted.manager.close();
});


test('packaged main merges failed same-contact messages and replies once using newest WeChat context', async t => {
  const shared = { config: { bots: [binding] }, key: null, file: null, failDispatchCount: 1, pendingFailedReceipts: true };
  const host = makeHost(shared); t.after(() => host.manager.close());
  await host.tool('list_bindings'); await host.tool('begin_login', { id: 'a' }); await host.tool('check_login', { id: 'a' });
  await host.tool('upsert_binding', { id: 'a', name: 'A', companion_id: 'buddy-a', enabled: true });
  const state = host.manager.bot('a');
  const ingest = (id, text, token) => host.manager.ingest(state, state.generation, { message_id: id, message_type: 1,
    from_user_id: 'wechat-peer', context_token: token, item_list: [{ type: 1, text_item: { text } }] });
  ingest(801, '前一条', 'old-context'); await host.drainEvents();
  assert.equal(host.dispatches.length, 1);
  ingest(802, '补充内容', 'latest-context'); await host.drainEvents();
  assert.equal(host.dispatches.length, 2); assert.equal(host.dispatches[1].text, '前一条\n\n补充内容');
  assert.equal(host.manager.requests.get(host.dispatches[0].requestKey.slice(3)).state, 'superseded');
  assert.equal(host.manager.status().bots[0].stats.rejected, 0);
  const reply = await host.tool('reply_to_wechat', { text: '合并后的回答', session_context: { session_id: 'session-a' } });
  assert.equal(reply.ok, true); assert.equal(host.deliveries.length, 1);
  assert.equal(host.deliveries[0].contextToken, 'latest-context'); assert.equal(host.deliveries[0].peerId, 'wechat-peer');
  const snapshot = await host.tool('list_bindings'); assert.equal(snapshot.result.dispatchRetries.length, 0);
});

test('packaged main migrates legacy KV projectSessions to fs, keeps /kv bounded, and auto-archives expired hidden tasks into project archive', async t => {
  const route = { agentKind: 'codex', providerId: 'local', model: 'test', effort: 'high', fastMode: false };
  const oldAt = Date.now() - 4 * 24 * 60 * 60 * 1000;
  const hostTasks = new Map([
    ['old-hidden', { taskId: 'old-hidden', status: 'active', hidden: true }],
    ['fresh-hidden', { taskId: 'fresh-hidden', status: 'active', hidden: true }],
    ['session-a', { taskId: 'session-a', status: 'active', hidden: false }],
  ]);
  const shared = {
    quietSupported: true,
    taskOperations: ['get', 'archive', 'setHidden'],
    hostTasks,
    projectSessionsFile: JSON.stringify({
      schemaVersion: 1,
      sessions: {
        'old-hidden': { lastActiveAt: oldAt, archived: false },
        'fresh-hidden': { lastActiveAt: Date.now() - 12 * 60 * 60 * 1000, archived: false },
      },
    }),
    config: {
      execution: { project: 'C:/project', route, archiveDays: 3 },
      bots: [{ id: 'a', name: 'A', companionId: 'project-a', enabled: true, mode: 'project' }],
      projectSessions: ['legacy-kv-session'],
    },
    key: null,
    file: null,
  };
  const host = makeHost(shared); t.after(() => host.manager.close());
  await host.tool('list_bindings');
  await new Promise(resolve => setImmediate(resolve));
  // Legacy KV projectSessions migrated out of /kv into cindy.fs.
  assert.equal(Object.hasOwn(shared.config, 'projectSessions'), false);
  const ledger = JSON.parse(shared.projectSessionsFile);
  assert.ok(ledger.sessions['legacy-kv-session']);
  assert.equal(ledger.sessions['old-hidden'].archived, true);
  assert.equal(ledger.sessions['fresh-hidden'].archived, false);
  assert.deepEqual(shared.taskOps, [['archive', 'old-hidden'], ['setHidden', 'old-hidden', false]]);
  assert.deepEqual(hostTasks.get('old-hidden'), { taskId: 'old-hidden', status: 'archived', hidden: false });
  assert.deepEqual(hostTasks.get('fresh-hidden'), { taskId: 'fresh-hidden', status: 'active', hidden: true });
  // Project sessions remain blocked from proactive send_to_wechat even after leaving /kv.
  assert.equal((await host.tool('send_to_wechat', { id: 'a', text: 'blocked', session_context: { session_id: 'old-hidden' } })).errorCode, 'WRONG_COMPANION');
  assert.equal((await host.tool('send_to_wechat', { id: 'a', text: 'blocked', session_context: { session_id: 'legacy-kv-session' } })).errorCode, 'WRONG_COMPANION');

  // Updating archiveDays via UI validates bounds and saves cleanly.
  assert.equal((await host.ui('save_execution', { archiveDays: 8 })).code, 'INVALID_CONFIG');
  assert.equal((await host.ui('save_execution', { archiveDays: 1 })).ok, true);
  assert.equal(shared.config.execution.archiveDays, 1);
  assert.equal(Object.hasOwn(shared.config, 'projectSessions'), false);
});

test('packaged main saves, renders and dispatches ACP plugin engine (Antigravity) and smart modelGroup routes', async t => {
  const acpRoute = { agentKind: 'acp', providerId: 'acp-plugin:_root__cindy-antigravity-acp:agy', model: 'gemini-4-neon', effort: 'high', fastMode: false };
  const smartRoute = { ...acpRoute, modelGroup: '16c09b79-f1f0-475f-8897-35814ed02a82' };
  const shared = { config: { bots: [{ id: 'a', name: 'A', companionId: 'project-a', enabled: true, mode: 'project' }] }, key: null, file: null };
  const host = makeHost(shared); t.after(() => host.manager.close());
  assert.equal((await host.ui('save_execution', { project: 'C:/project', route: acpRoute })).ok, true);
  assert.deepEqual(shared.config.execution.route, acpRoute);
  assert.equal((await host.ui('save_bot_route', { id: 'a', mode: 'project', execution: { project: '', route: smartRoute } })).ok, true);
  assert.deepEqual(shared.config.bots[0].execution.route, smartRoute);
  const snapshot = (await host.ui('list_bindings')).result;
  const nodes = mountSettings(snapshot, async action => action === 'list_bindings' ? { ok: true, result: snapshot } : { ok: true, result: { targets: [] } });
  await new Promise(resolve => setImmediate(resolve));
  assert.match(nodes.get('execution-summary').textContent, /gemini-4-neon（插件引擎） · high/);
  assert.ok(nodes.get('bots').querySelectorAll('p').some(p => /独立模型：gemini-4-neon（智能路由） · high/.test(p.textContent)));
  await host.tool('begin_login', { id: 'a' }); await host.tool('check_login', { id: 'a' });
  assert.equal((await host.ui('upsert_binding', { id: 'a', name: 'A', companion_id: 'project-a', enabled: true })).ok, true);
  const state = host.manager.bot('a');
  const event = host.manager.ingest(state, state.generation, { message_id: 950, message_type: 1, from_user_id: 'wechat-peer', context_token: 'ctx-acp',
    item_list: [{ type: 1, text_item: { text: '测试 ATY 模型' } }] }, false);
  host.manager.notifyInbound(await host.manager.prepareInbound(event)); await host.drainEvents();
  assert.equal(host.dispatches.length, 1);
  assert.deepEqual(structuredClone(host.dispatches[0].route), smartRoute);
});

test('quiet background task failure reveals the task, sends Cindy error toast + badge, and notifies the WeChat user once', async t => {
  const route = { agentKind: 'acp', providerId: 'acp-plugin:_root__cindy-antigravity-acp:agy', model: 'gemini-4-neon', effort: 'high', fastMode: false };
  const hostTasks = new Map();
  let runStatus = 'failed';
  const shared = {
    quietSupported: true,
    taskOperations: ['create', 'get', 'send', 'getRun', 'setHidden', 'archive'],
    hostTasks,
    taskApi: {
      create: async () => {
        const task = { taskId: 'quiet-session-1', revision: 1, status: 'active', hidden: true };
        hostTasks.set(task.taskId, task);
        return { ...task };
      },
      send: async req => ({ taskId: req.taskId, runId: 'quiet-run-1' }),
      getRun: async () => ({ taskId: 'quiet-session-1', runId: 'quiet-run-1', status: runStatus }),
    },
    config: {
      execution: { project: 'C:/project', route },
      bots: [{ id: 'a', name: '教练', companionId: 'project-a', enabled: true, mode: 'project', quiet: true }],
    },
    key: null,
    file: null,
  };
  const host = makeHost(shared); t.after(() => host.manager.close());
  await host.tool('list_bindings'); await host.tool('begin_login', { id: 'a' }); await host.tool('check_login', { id: 'a' });
  const state = host.manager.bot('a');
  const event = host.manager.ingest(state, state.generation, { message_id: 960, message_type: 1, from_user_id: 'wechat-peer', context_token: 'ctx-quiet',
    item_list: [{ type: 1, text_item: { text: '你好教练' } }] }, false);
  host.manager.notifyInbound(await host.manager.prepareInbound(event)); await host.drainEvents();
  assert.equal(hostTasks.get('quiet-session-1').hidden, true);
  await host.tickReceipt();
  assert.equal(hostTasks.get('quiet-session-1').hidden, false);
  assert.deepEqual(shared.taskOps, [['setHidden', 'quiet-session-1', false]]);
  assert.equal(state.lastErrorCode, 'FAILED_WITHOUT_REPLY');
  assert.equal(state.stats.rejected, 1);
  assert.equal(state.stats.delivered, 0);
  assert.equal(host.toasts.length, 1);
  assert.equal(host.toasts[0].tone, 'error');
  assert.match(host.toasts[0].text, /教练 · 模型执行失败，未回复微信，已显示到任务列表/);
  assert.equal(host.badges.length, 1);
  assert.equal(host.badges[0].unread, true);
  assert.match(host.badges[0].summary, /教练：模型执行失败/);
  assert.equal(host.deliveries.length, 1);
  assert.equal(host.deliveries[0].peerId, 'wechat-peer');
  assert.match(host.deliveries[0].text, /模型处理失败/);
});

test('Electron contextBridge stripped errors keep ROUTE_UNAVAILABLE via pipe, fail immediately without 13m retry, and notify Cindy + WeChat', async t => {
  const route = { agentKind: 'acp', providerId: 'acp-plugin:_root__cindy-antigravity-acp:agy', model: 'gemini-4-neon', effort: 'high', fastMode: false };
  const shared = {
    quietSupported: true,
    taskApi: {
      // Simulate Electron contextBridge stripping `.code` on thrown convenience Errors.
      create: async () => { throw new Error('Model route is unavailable'); },
    },
    pipeHandler: async msg => {
      if (msg.type === 'tasks-request' && msg.kind === 'capabilities')
        return { ok: true, data: { createPermissionMode: true, messageContext: true, messageAttachments: { kinds: ['image'] }, hiddenTasks: true, imProjects: true, imProjectOverrides: true } };
      if (msg.type === 'tasks-request' && msg.kind === 'imProjects')
        return { ok: true, data: { projects: [{ id: 'C:/project', directory: 'C:/project' }] } };
      if (msg.type === 'tasks-request' && msg.kind === 'create')
        return { ok: false, error: { code: 'ROUTE_UNAVAILABLE', message: 'Selected model route is unavailable', retryable: false } };
      return {};
    },
    config: {
      execution: { project: 'C:/project', route },
      bots: [{ id: 'a', name: '璐璐', companionId: 'project-a', enabled: true, mode: 'project', quiet: true }],
    },
    key: null,
    file: null,
  };
  const host = makeHost(shared); t.after(() => host.manager.close());
  await host.tool('list_bindings'); await host.tool('begin_login', { id: 'a' }); await host.tool('check_login', { id: 'a' });
  const state = host.manager.bot('a');
  const event = host.manager.ingest(state, state.generation, { message_id: 970, message_type: 1, from_user_id: 'wechat-peer', context_token: 'ctx-route',
    item_list: [{ type: 1, text_item: { text: '在吗' } }] }, false);
  host.manager.notifyInbound(await host.manager.prepareInbound(event)); await host.drainEvents();
  // Must fail immediately (no 3m/10m retry timer) with exact ROUTE_UNAVAILABLE error code.
  assert.equal(host.timers.length, 0);
  assert.equal(state.lastErrorCode, 'ROUTE_UNAVAILABLE');
  assert.equal(host.toasts.length, 1);
  assert.equal(host.toasts[0].tone, 'error');
  assert.match(host.toasts[0].text, /璐璐 · 所选模型或引擎不可用/);
  assert.equal(host.badges.length, 1);
  assert.match(host.badges[0].summary, /璐璐：模型不可用/);
  assert.equal(host.deliveries.length, 1);
  assert.match(host.deliveries[0].text, /当前所选模型暂时不可用/);
  const snapshot = (await host.ui('list_bindings')).result;
  const card = renderSettings(snapshot);
  assert.match(card.error, /所选模型、插件引擎或智能路由当前不可用/);
});
