import test from 'node:test';
import assert from 'node:assert/strict';
import { validateConfig, ReplyRouter } from '../src/core.mjs';
const route = { agentKind: 'codex', providerId: 'local', model: 'test', effort: 'high', fastMode: false };
const quietCaps = { hiddenTasks: true, imProjects: true, imProjectOverrides: true, messageAttachments: { kinds: ['image'] } };
const imProjects = async () => ({ projects: [{ id: 'C:\\Project', directory: 'C:\\Project' }] });
const config = { execution: { project: 'C:/project', route }, bots: [
  { id: 'a', name: 'A', companionId: 'a-partner', enabled: true },
  { id: 'b', name: 'B', companionId: 'b-partner', enabled: true }] };
test('Bot project overrides coexist with companion forwarding and survive config reload', async () => {
  const override = { ...route, model:'other-model', effort:'low' };
  const saved = validateConfig({ ...config, bots: [
    {...config.bots[0],mode:'project',execution:{project:'',route:override}},
    {...config.bots[1],mode:'project'},
    {id:'c',name:'C',companionId:'c-partner',enabled:true,mode:'companion'}] });
  const loaded = validateConfig(JSON.parse(JSON.stringify(saved)));
  const sent=[];
  const router=new ReplyRouter({targets:{capabilities:async()=>({delegation:{execution:true}}),resolve:async()=>{},send:async req=>{sent.push(req);return {accepted:true,taskId:'session-'+sent.length};}},tasks:{capabilities:async()=>({messageContext:true,createPermissionMode:true})},rejectInbound:async()=>{}});
  router.setConfig(loaded);
  for(const id of ['a','b','c'])await router.receive({requestId:id,botConfigId:id,text:'hello',generation:1});
  assert.equal(sent[0].target.kind,'project');assert.deepEqual(sent[0].route,override);
  assert.deepEqual(sent[1].route,route);
  assert.deepEqual(sent[2].target,{kind:'bot',id:'c-partner'});assert.equal(sent[2].route,undefined);assert.ok(sent[2].delegation);
  assert.deepEqual(loaded.execution.route,route);router.reset();
});
test('shared project route survives validation; remote routes fail instead of silently changing source', () => {
  assert.deepEqual(validateConfig(config).execution, config.execution);
  assert.throws(() => validateConfig({ ...config, execution: { ...config.execution, route: { ...route, agentDeviceId: 'other' } } }), { code: 'INVALID_CONFIG' });
  assert.equal(validateConfig({bots:config.bots}).execution, undefined);
  const router = new ReplyRouter({});
  router.setConfig(validateConfig({...config,execution:{project:'C:/project',route:null}}));assert.equal(router.execution,undefined);
  router.setConfig(validateConfig({...config,execution:{project:'',route}}));assert.equal(router.execution,undefined);
  router.setConfig(validateConfig(config));assert.deepEqual(router.execution,config.execution);
  const partial=validateConfig({execution:{project:'C:/project',route:null},bots:[{id:'a',name:'A',companionId:'project-a',enabled:true}]});
  assert.equal(partial.bots[0].enabled,false);
});
test('unreadable memory rejects immediately with a specific error instead of dispatch retry exhaustion', async () => {
  const rejected=[];
  const router=new ReplyRouter({beforeDispatch:async()=>{throw Object.assign(new Error('memory'),{code:'MEMORY_READ_FAILED'});},rejectInbound:async(id,code)=>rejected.push(code)});
  router.setConfig(config);await router.receive({requestId:'memory-fail',botConfigId:'a',text:'hello',generation:1});
  assert.deepEqual(rejected,['MEMORY_READ_FAILED']);assert.deepEqual(router.pendingRetries(),[]);
});
test('project inputs retain pure text, separate Bot memories and original task reply identity', async () => {
  const sent = [], replies = [], sessions = [];
  const router = new ReplyRouter({
    targets: { resolve: async x => x, send: async x => { sent.push(x); return { accepted:true,taskId:`task-${sent.length}` }; } },
    tasks: {capabilities:async()=>({messageContext:true,createPermissionMode:true})}, beforeDispatch: e => { e.memory = 'memory-'+e.botConfigId; },
    onProjectSession: async id => sessions.push(id), nodeReply: async x => { replies.push(x); return { delivered:true }; }, rejectInbound:async()=>{} });
  router.setConfig(validateConfig(config));
  for (const id of ['a','b']) await router.receive({requestId:id,botConfigId:id,peerId:'peer',text:'你好',generation:1});
  assert.equal(sent[0].text, '你好'); assert.deepEqual(sent[0].target,{kind:'project',id:'C:/project'});
  assert.deepEqual(sent[0].route,route); assert.equal(sent[0].delegation,undefined);
  assert.equal(sent[0].context,undefined); assert.equal(sent[1].context,undefined);
  assert.deepEqual(sessions,['task-1','task-2']);
  await assert.rejects(router.reply('a','wrong','task-2'),{code:'WRONG_COMPANION'});
  await router.reply('a','answer','task-1'); assert.equal(replies[0].requestId,'a'); router.reset();
});
test('queued input pins original project/model across a settings change', async () => {
  const sent=[];
  const router=new ReplyRouter({targets:{resolve:async()=>{},send:async x=>{sent.push(x);return {accepted:true,taskId:'t'+sent.length};}},tasks:{capabilities:async()=>({messageContext:true,createPermissionMode:true})},nodeReply:async()=>({}),rejectInbound:async()=>{}});
  router.setConfig(config);
  await router.receive({requestId:'1',botConfigId:'a',text:'first',generation:1});
  await router.receive({requestId:'2',botConfigId:'a',text:'second',generation:1});
  router.setConfig({...config,execution:{project:'C:/new',route:{...route,effort:'low'}}});
  await router.reply('1','answer','t1'); await new Promise(r=>setImmediate(r));
  assert.deepEqual(sent[1].target,{kind:'task',id:'t1'}); assert.equal(sent[1].route,undefined); router.reset();
});

test('window validates bounds and renews after expiry', async () => {
 for(const hours of [0,25,1.5]) assert.throws(()=>validateConfig({...config,execution:{...config.execution,sessionHours:hours}}),{code:'INVALID_CONFIG'});
 for(const hours of [1,24]) assert.equal(validateConfig({...config,execution:{...config.execution,sessionHours:hours}}).execution.sessionHours,hours);
 let now=0; const sent=[];
 const router=new ReplyRouter({now:()=>now,targets:{resolve:async()=>{},send:async x=>{sent.push(x);return {accepted:true,taskId:x.target.kind==='task'?x.target.id:'t'+sent.length};}},tasks:{capabilities:async()=>({messageContext:true,createPermissionMode:true})},nodeReply:async()=>({}),rejectInbound:async()=>{}});
 router.setConfig(config);
 for(let n=0;n<3;n++){now=n===2?4*3600000:n*3600000;await router.receive({requestId:String(n),botConfigId:'a',peerId:'p',text:'hello',generation:1});await router.reply(String(n),'answer',n===2?'t3':'t1');}
 assert.equal(sent[0].permissionMode,'bypassPermissions');assert.equal(sent[1].target.kind,'task');assert.equal(sent[1].permissionMode,undefined);assert.equal(sent[2].target.kind,'project');router.reset();
});

test('quiet project tasks keep the original route and reuse only an active hidden task', async () => {
  const sent = [], created = [], replies = [], notices = [], normal = [];
  const tasks = new Map();
  const router = new ReplyRouter({
    targets: { resolve: async () => {}, send: async message => { normal.push(message); return { accepted: true, taskId: 'normal' }; } },
    tasks: { capabilities: async () => ({ ...quietCaps, messageContext: true, createPermissionMode: true }), imProjects,
      create: async request => {
        created.push(request);
        const task = { taskId: `task-${created.length}`, revision: 7, status: 'active', hidden: true };
        tasks.set(task.taskId, task); return { ...task };
      },
      get: async ({ taskId }) => ({ ...tasks.get(taskId) }),
      send: async message => { sent.push(message); return { taskId: message.taskId, runId: message.requestKey }; } },
    quietGrant: () => 'confirmed-grant',
    nodeReply: async reply => replies.push(reply), rejectInbound: async () => {},
    notifyQuietIssue: async (...args) => notices.push(args),
  });
  router.setConfig(validateConfig({ ...config, bots: [{ ...config.bots[0], quiet: true }, config.bots[1]] }));
  const image = { base64: 'aW1hZ2U=', name: 'image.png' };
  const receive = (requestId, botConfigId = 'a', attachments) =>
    router.receive({ requestId, botConfigId, peerId: 'peer', text: '你好', generation: 1, attachments });
  await receive('first', 'a', [image]);
  await router.reply('first', 'one', 'task-1');
  await receive('follow-up');
  await router.reply('follow-up', 'two', 'task-1');
  tasks.get('task-1').hidden = false;
  await receive('after-reveal');
  await receive('normal', 'b');
  assert.deepEqual(sent.map(message => [message.taskId, message.expectedRevision]), [['task-1', 7], ['task-1', 7], ['task-2', 7]]);
  assert.deepEqual(created.map(request => [request.hidden, request.imProject]), [[true, 'C:\\Project'], [true, 'C:\\Project']]);
  assert.deepEqual(normal[0].target, { kind: 'project', id: 'C:/project' });
  assert.deepEqual(sent[0].attachments, [image]);
  assert.equal(sent[0].text, '你好');
  assert.deepEqual(created[0].imOverride, { route, permissionMode: 'bypassPermissions', permissionGrant: 'confirmed-grant' });
  assert.deepEqual(replies.map(reply => reply.text), ['one', 'two']);
  assert.deepEqual(notices, []);
  router.reset();
});

test('quiet runs alert once while awaiting action and report a failed run without a reply', async () => {
  const timers = [], notices = [], rejected = [];
  const task = { taskId: 'task-1', revision: 1, hidden: true, status: 'active' };
  let status = 'running';
  const router = new ReplyRouter({
    tasks: { capabilities: async () => quietCaps, imProjects, create: async () => task, get: async () => task,
      send: async () => ({ taskId: 'task-1', runId: 'run-1' }),
      getRun: async () => ({ taskId: 'task-1', runId: 'run-1', status }) },
    notifyQuietIssue: async (...args) => { notices.push(args); return true; },
    rejectInbound: async (...args) => rejected.push(args),
    setTimer: callback => timers.push(callback),
  });
  router.setConfig(validateConfig({ ...config, bots: [{ ...config.bots[0], quiet: true }] }));
  await router.receive({ requestId: 'current', botConfigId: 'a', text: 'hello', generation: 1 });
  router.quietInteraction('another-task', 'unrelated', true);
  router.quietInteraction('task-1', 'approval', true);
  await timers.shift()();
  await timers.shift()();
  assert.deepEqual(notices, [['a', 'waiting']]);
  assert.deepEqual(router.waitingQuietBots(), ['a']);
  status = 'failed';
  await timers.shift()();
  assert.deepEqual(rejected, [['current', 'FAILED_WITHOUT_REPLY']]);
  assert.deepEqual(notices, [['a', 'waiting'], ['a', 'unreplied']]);
  assert.deepEqual(router.waitingQuietBots(), []);
});

test('an uncertain IM send reuses the same task, revision and request key without merging a newer WeChat input', async () => {
  const timers = [], sends = [], rejected = [];
  let creates = 0;
  const task = { taskId: 'quiet-task', revision: 3, hidden: true, status: 'active' };
  const router = new ReplyRouter({
    tasks: { capabilities: async () => quietCaps, imProjects, get: async () => task,
      create: async () => { creates++; return task; },
      send: async request => {
        sends.push(request);
        if (sends.length === 1) throw Object.assign(new Error('lost acknowledgement'), { code: 'DELIVERY_UNCERTAIN' });
        return { taskId: task.taskId, runId: request.requestKey };
      } },
    rejectInbound: async (...args) => rejected.push(args),
    setTimer: callback => { timers.push(callback); return callback; },
    clearTimer: callback => { const index = timers.indexOf(callback); if (index >= 0) timers.splice(index, 1); },
    nodeReply: async () => {},
  });
  router.setConfig(validateConfig({ ...config, bots: [{ ...config.bots[0], quiet: true }] }));
  const receive = (requestId, text) => router.receive({ requestId, text, botConfigId: 'a', peerId: 'peer', generation: 1 });
  await receive('first', 'first message');
  await receive('second', 'second message');
  await timers.shift()();
  assert.deepEqual(sends[1], sends[0]);
  assert.equal(creates, 1);
  await router.reply('first', 'first reply', task.taskId);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(sends[2].requestKey, 'wx-second');
  assert.equal(sends[2].text, 'second message');
  assert.deepEqual(rejected, []);
  router.reset();
});

test('an uncertain IM creation replays the original title after the Bot is renamed', async () => {
  const timers = [], creates = [];
  const task = { taskId: 'quiet-task', revision: 1, hidden: true, status: 'active' };
  const router = new ReplyRouter({
    tasks: { capabilities: async () => quietCaps, imProjects, get: async () => task,
      create: async request => {
        creates.push(request);
        if (creates.length === 1) throw new Error('lost acknowledgement');
        return task;
      },
      send: async () => ({ taskId: task.taskId, runId: 'run-1' }) },
    rejectInbound: async () => {},
    setTimer: callback => { timers.push(callback); return callback; },
    clearTimer: () => {},
  });
  const first = { ...config.bots[0], quiet: true };
  router.setConfig(validateConfig({ ...config, bots: [first] }));
  await router.receive({ requestId: 'first', text: 'hello', botConfigId: 'a', generation: 1 });
  router.setConfig(validateConfig({ ...config, bots: [{ ...first, name: 'Renamed' }] }));
  await timers.shift()();
  assert.deepEqual(creates[1], creates[0]);
  router.reset();
});

test('ACP plugin engine routes (e.g. Antigravity) and smart modelGroup routes validate and pass through intact', async () => {
  const acpRoute = { agentKind: 'acp', providerId: 'acp-plugin:_root__cindy-antigravity-acp:agy', model: 'gemini-4-neon', effort: 'high', fastMode: false };
  const smartRoute = { ...acpRoute, modelGroup: '16c09b79-f1f0-475f-8897-35814ed02a82' };
  const saved = validateConfig({
    execution: { project: 'C:/project', route: acpRoute },
    bots: [
      { id: 'a', name: 'A', companionId: 'project-a', enabled: true, mode: 'project', quiet: true },
      { id: 'b', name: 'B', companionId: 'project-b', enabled: true, mode: 'project', execution: { project: '', route: smartRoute } },
    ],
  });
  const loaded = validateConfig(JSON.parse(JSON.stringify(saved)));
  assert.deepEqual(loaded.execution.route, acpRoute);
  assert.deepEqual(loaded.bots[1].execution.route, smartRoute);
  assert.throws(() => validateConfig({ execution: { project: 'C:/project', route: { ...acpRoute, providerId: 'not-acp-prefix' } }, bots: [] }), { code: 'INVALID_CONFIG' });
  assert.throws(() => validateConfig({ execution: { project: 'C:/project', route: { ...acpRoute, fastMode: true } }, bots: [] }), { code: 'INVALID_CONFIG' });
  assert.throws(() => validateConfig({ execution: { project: 'C:/project', route: { ...acpRoute, modelGroup: '   ' } }, bots: [] }), { code: 'INVALID_CONFIG' });
  assert.throws(() => validateConfig({ execution: { project: 'C:/project', route: { ...acpRoute, agentDeviceId: 'remote-pc' } }, bots: [] }), { code: 'INVALID_CONFIG' });

  const created = [], sent = [];
  const task = { taskId: 'quiet-acp', revision: 1, hidden: true, status: 'active' };
  const router = new ReplyRouter({
    targets: { resolve: async () => {}, send: async req => { sent.push(req); return { accepted: true, taskId: 'normal-smart' }; } },
    tasks: { capabilities: async () => ({ ...quietCaps, messageContext: true, createPermissionMode: true }), imProjects,
      create: async req => { created.push(req); return { ...task }; },
      get: async () => ({ ...task }),
      send: async req => ({ taskId: req.taskId, runId: req.requestKey }) },
    rejectInbound: async () => {},
  });
  router.setConfig(loaded);
  await router.receive({ requestId: 'r1', botConfigId: 'a', peerId: 'p1', text: 'hi', generation: 1 });
  await router.receive({ requestId: 'r2', botConfigId: 'b', peerId: 'p2', text: 'hi', generation: 1 });
  assert.deepEqual(created[0].imOverride.route, acpRoute);
  assert.deepEqual(sent[0].route, smartRoute);
  router.reset();
});

test('quiet run failure reveals hidden task, forgets reuse cache and emits detailed notifyIssue; ROUTE_UNAVAILABLE fails immediately', async () => {
  const timers = [], issues = [], rejected = [], revealed = [];
  const task = { taskId: 'quiet-fail-1', revision: 1, hidden: true, status: 'active' };
  let createCalls = 0, runStatus = 'failed';
  const router = new ReplyRouter({
    tasks: {
      capabilities: async () => ({ ...quietCaps, operations: ['create', 'get', 'send', 'getRun', 'setHidden'] }),
      imProjects,
      create: async () => { createCalls++; return { ...task, taskId: `quiet-fail-${createCalls}` }; },
      get: async ({ taskId }) => ({ ...task, taskId }),
      send: async req => ({ taskId: req.taskId, runId: `run-${createCalls}` }),
      getRun: async ({ runId }) => ({ taskId: `quiet-fail-${createCalls}`, runId, status: runStatus }),
      setHidden: async req => { revealed.push(req); return { ...task, hidden: req.hidden }; },
    },
    notifyIssue: async (...args) => { issues.push(args); return true; },
    rejectInbound: async (...args) => rejected.push(args),
    setTimer: callback => { const t = { callback }; timers.push(t); return t; },
    clearTimer: t => { const i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); },
  });
  router.setConfig(validateConfig({ ...config, bots: [{ ...config.bots[0], quiet: true }] }));
  await router.receive({ requestId: 'q1', botConfigId: 'a', peerId: 'p1', text: 'hello', generation: 1 });
  await timers.shift().callback();
  assert.deepEqual(rejected, [['q1', 'FAILED_WITHOUT_REPLY']]);
  assert.deepEqual(revealed, [{ taskId: 'quiet-fail-1', hidden: false }]);
  assert.deepEqual(issues, [['a', 'unreplied', { code: 'FAILED_WITHOUT_REPLY', revealed: true, quiet: true }]]);
  // Next message starts a fresh quiet task instead of reusing the revealed failed task.
  runStatus = 'running';
  await router.receive({ requestId: 'q2', botConfigId: 'a', peerId: 'p1', text: 'again', generation: 1 });
  assert.equal(createCalls, 2);
  router.reset();

  // ROUTE_UNAVAILABLE fails immediately with zero retries and notifies in non-quiet mode too.
  const routeIssues = [], routeRejected = [];
  const nonQuiet = new ReplyRouter({
    targets: { resolve: async () => {}, send: async () => { throw Object.assign(new Error('model unavailable'), { code: 'ROUTE_UNAVAILABLE' }); } },
    tasks: { capabilities: async () => ({ messageContext: true, createPermissionMode: true }) },
    notifyIssue: async (...args) => { routeIssues.push(args); return true; },
    rejectInbound: async (...args) => routeRejected.push(args),
  });
  nonQuiet.setConfig(validateConfig(config));
  await nonQuiet.receive({ requestId: 'nr1', botConfigId: 'a', peerId: 'p1', text: 'hello', generation: 1 });
  assert.deepEqual(nonQuiet.pendingRetries(), []);
  assert.deepEqual(routeRejected, [['nr1', 'ROUTE_UNAVAILABLE']]);
  assert.deepEqual(routeIssues, [['a', 'dispatch', { code: 'ROUTE_UNAVAILABLE', quiet: false }]]);
});
