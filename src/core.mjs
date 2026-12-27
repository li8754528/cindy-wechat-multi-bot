import { projectSettings, executionReady, botExecution, botProjectMode, supportsQuiet, quietProject } from './project-settings.mjs';
export function fail(code, message) {
  throw Object.assign(new Error(message), { code });
}
export function validateConfig(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('INVALID_CONFIG', '配置必须是对象。');
  const bots = value.bots ?? [];
  if (!Array.isArray(bots) || bots.length > 32) fail('INVALID_CONFIG', '最多配置 32 组 Bot。');
  const ids = new Set(), companions = new Set();
  const execution = projectSettings(value.execution);
  return { schemaVersion: 1, ...(execution ? { execution } : {}), bots: bots.map(bot => {
    if (!bot || !/^[a-zA-Z0-9_-]{1,48}$/.test(bot.id ?? '') ||
        typeof bot.name !== 'string' || !bot.name.trim() || bot.name.length > 60 ||
        typeof bot.companionId !== 'string' || bot.companionId.length > 200 ||
        (bot.companionId !== '' && !bot.companionId.trim()) || (bot.enabled && !bot.companionId) ||
        typeof bot.enabled !== 'boolean') fail('INVALID_CONFIG', '每组需要有效的标识、名称、伙伴和启用状态。');
    if (ids.has(bot.id) || bot.companionId && companions.has(bot.companionId)) fail('DUPLICATE_BINDING', '每个 Bot 和每个伙伴只能出现在一组绑定中。');
    ids.add(bot.id); if (bot.companionId) companions.add(bot.companionId);
    if (bot.mode !== undefined && !['project', 'companion'].includes(bot.mode)) fail('INVALID_CONFIG', '请选择项目或伙伴模式。');
    if (bot.quiet !== undefined && typeof bot.quiet !== 'boolean') fail('INVALID_CONFIG', '静默运行设置无效。');
    const ownExecution = projectSettings(bot.execution);
    // Whitelist persisted fields: tokens and arbitrary extra fields never reach /kv.
    return { id: bot.id, name: bot.name.trim(), companionId: bot.companionId,
      ...(bot.mode ? { mode: bot.mode } : {}), ...(ownExecution ? { execution: ownExecution } : {}),
      ...(bot.quiet === true ? { quiet: true } : {}),
      enabled: bot.enabled && (!!botExecution(bot, execution) || bot.companionId !== `project-${bot.id}`) };
  }) };
}

// Replies use the original request and host-stamped session context. Proactive
// sends have an explicit tool and only use peers already known to the Node worker.
// Neither path reads companion history.
const DISPATCH_RETRY_DELAYS = [3 * 60000, 10 * 60000];
const NON_RETRYABLE_DISPATCH = new Set(['MEMORY_READ_FAILED', 'SESSION_STORE_FAILED', 'PERMISSION_DENIED', 'UNSUPPORTED_CAPABILITY', 'QUIET_UNAVAILABLE', 'INVALID_PARAMS',
  'INVALID_INPUT', 'INVALID_REQUEST', 'ROUTE_UNAVAILABLE', 'TASK_NOT_FOUND', 'IDEMPOTENCY_CONFLICT',
  'BINDING_CHANGED', 'STALE_CONNECTION', 'REQUEST_EXPIRED', 'REQUEST_KEY_CONFLICT', 'SUPERSEDED', 'TARGET_NOT_HIDDEN',
  'QUIET_PROJECT_UNAVAILABLE', 'CONFIRMATION_REQUIRED', 'REVISION_CONFLICT', 'PROJECT_MISMATCH']);
const taskTerminal = { completed: 'COMPLETED_WITHOUT_REPLY', failed: 'FAILED_WITHOUT_REPLY',
  cancelled: 'CANCELLED_WITHOUT_REPLY', interrupted: 'INTERRUPTED_WITHOUT_REPLY' };
const matchesTarget = (receipt, entry) => entry.dispatchTarget ? receipt.target?.kind === entry.dispatchTarget.kind && receipt.target.id === entry.dispatchTarget.id : entry.execution
  ? receipt.target?.kind === 'project' && receipt.target.id === entry.execution.project
  : receipt.target?.kind === 'bot' && receipt.target.id === entry.companionId;
export class ReplyRouter {
  constructor({ targets, tasks, nodeReply, rejectInbound, readImages = async () => [], beforeDispatch = async () => {}, onProjectSession = async () => {},
    notifyIssue, notifyQuietIssue = async () => false, quietGrant = () => undefined,
    setTimer = (...args) => globalThis.setTimeout(...args),
    clearTimer = (...args) => globalThis.clearTimeout(...args), now = Date.now }) {
    this.targets = targets; this.nodeReply = nodeReply; this.rejectInbound = rejectInbound;
    this.tasks = tasks; this.readImages = readImages; this.beforeDispatch = beforeDispatch;
    this.onProjectSession = onProjectSession;
    this.notifyIssue = notifyIssue;
    this.notifyQuietIssue = notifyQuietIssue;
    this.quietGrant = quietGrant;
    this.setTimer = setTimer; this.clearTimer = clearTimer; this.now = now;
    this.routes = new Map(); this.requests = new Map(); this.lanes = new Map(); this.current = new Map(); this.generations = new Map();
    this.inboundTails = new Map(); this.inboundEpochs = new Map(); this.resetEpoch = 0;
    this.projectConversations = new Map(); this.bindingSessions = new Map(); this.replyCalls = new Map(); this.sendCalls = new Map();
  }
  setConfig(config) {
    this.defaults = config.execution;
    this.execution = executionReady(config.execution) ? config.execution : undefined;
    const next = new Map(config.bots.map(bot => [bot.id, bot]));
    for (const [id, route] of this.routes) {
      const replacement = next.get(id);
      if (!replacement?.enabled || replacement.companionId !== route.companionId) this.invalidateInbound(id);
    }
    for (const id of this.routes.keys()) if (!next.has(id)) { this.cancelBot(id); this.generations.delete(id); }
    for (const entry of this.requests.values()) {
      const route = next.get(entry.botConfigId);
      if (!route?.enabled || route.companionId !== entry.companionId) { entry.state = 'cancelled'; entry.finish?.(); }
    }
    this.routes = next;
  }
  reset() {
    this.projectConversations.clear(); this.resetEpoch++; this.inboundTails.clear(); this.inboundEpochs.clear();
    for (const entry of this.requests.values()) { entry.state = 'cancelled'; entry.finish?.(); }
    this.requests.clear(); this.lanes.clear(); this.current.clear(); this.generations.clear();
    this.bindingSessions.clear(); this.replyCalls.clear(); this.sendCalls.clear();
  }
  bindSession(botConfigId, companionId, sessionId) {
    if (this.routes.get(botConfigId)?.companionId === companionId && typeof sessionId === 'string' && sessionId)
      this.bindingSessions.set(botConfigId, { companionId, sessionId });
  }
  rememberReplyCall(callId, record) {
    if (!callId) return; this.replyCalls.set(callId, record);
    if (this.replyCalls.size > 512) this.replyCalls.delete(this.replyCalls.keys().next().value);
  }
  invalidateInbound(botId) {
    this.inboundTails.delete(botId);
    this.inboundEpochs.set(botId, (this.inboundEpochs.get(botId) ?? 0) + 1);
  }
  cancelBot(botConfigId, generation, detachInbound = true) {
    if (detachInbound) this.invalidateInbound(botConfigId);
    for (const [id, entry] of this.requests) if (entry.botConfigId === botConfigId) {
      entry.state = 'cancelled'; entry.finish?.(); this.requests.delete(id);
    }
    this.lanes.delete(botConfigId); this.current.delete(botConfigId);
    if (Number.isInteger(generation)) this.generations.set(botConfigId, Math.max(generation, this.generations.get(botConfigId) ?? 0));
  }
  serializeInbound(botId, action) {
    const epoch = this.resetEpoch, botEpoch = this.inboundEpochs.get(botId);
    const pending = (this.inboundTails.get(botId) ?? Promise.resolve()).then(() => {
      if (epoch !== this.resetEpoch || botEpoch !== this.inboundEpochs.get(botId)) return;
      return action();
    });
    const tail = pending.catch(() => {}); this.inboundTails.set(botId, tail);
    void tail.then(() => { if (this.inboundTails.get(botId) === tail) this.inboundTails.delete(botId); });
    return pending;
  }
  receive(message) { return this.serializeInbound(message.botConfigId, () => this.receiveNow(message)); }
  async replaceFailed(message) {
    const blocker = this.requests.get(this.current.get(message.botConfigId));
    const old = blocker?.state === 'withdrawing'
      ? [...this.requests.values()].find(entry => entry.botConfigId === message.botConfigId && entry.state === 'queued') : blocker;
    if (!old || !['retry_wait', 'queued'].includes(old.state) || !message.peerId || old.peerId !== message.peerId || old.generation !== message.generation) return message;
    // tasks.send replays by task ID and request key, but has no safe withdrawal by key.
    if (old.execution?.quiet && old.sendAttempted) return message;
    // Only fold a contiguous same-user suffix. Never move content across another user's input.
    const entries = [...this.requests.values()].filter(entry => entry.botConfigId === message.botConfigId &&
      (entry === old || entry.state === 'queued'));
    if (entries.some(entry => entry.peerId !== message.peerId || entry.generation !== message.generation)) return message;
    const signature = part => JSON.stringify([part.text, (part.attachments ?? []).map(image => image.base64)]);
    const incoming = { text: message.text, attachments: message.attachments };
    const parts = signature(old) === signature(incoming) && entries.length === 1 ? [incoming]
      : [...entries.flatMap(entry => entry.parts ?? [{ text: entry.text, attachments: entry.attachments }])
        .filter(part => signature(part) !== signature(incoming)), incoming];
    const text = parts.map(part => part.text).join('\n\n');
    const attachments = [...new Map(parts.flatMap(part => part.attachments ?? []).map(image => [image.base64, image])).values()];
    if (text.length > 16000 || attachments.length > 4) return message; // Keep both inputs intact and ordered.
    const oldState = old.state; let withdrawal;
    if (old.sendAttempted) {
      if (typeof this.targets.get !== 'function' || typeof this.targets.cancel !== 'function') return message;
      try {
        const receipt = await this.targets.get({ requestKey: `wx-${old.requestId}` });
        if (!(receipt?.found === false || receipt?.found === true && receipt.requestKey === `wx-${old.requestId}` &&
          matchesTarget(receipt, old) && receipt.status === 'pending')) return message;
        try { withdrawal = await this.targets.cancel({ requestKey: `wx-${old.requestId}` }); }
        catch { /* Cancellation ACK may be lost. Fence the old request until the receipt confirms settlement. */ }
        withdrawal ??= {};
        if (withdrawal.cancelled !== true) withdrawal = {};
      } catch { return message; }
    }
    // Configuration/reset can change while awaiting the Host. Do not revive that input.
    if (old.state !== oldState || this.requests.get(old.requestId) !== old ||
      this.routes.get(old.botConfigId)?.companionId !== old.companionId || !this.routes.get(old.botConfigId)?.enabled) return message;
    if (old.retryTimer !== undefined) this.clearTimer(old.retryTimer);
    old.retryTimer = undefined; old.nextRetryAt = undefined;
    for (const entry of entries) {
      if (entry === old && withdrawal && withdrawal.settled !== true) {
        entry.state = 'withdrawing'; this.scheduleWithdrawal(entry); continue;
      }
      entry.state = 'superseded'; entry.finish();
      void this.rejectInbound(entry.requestId, 'REQUEST_SUPERSEDED').catch(() => {});
    }
    if (old.state === 'withdrawing') this.lanes.set(old.botConfigId, old.done);
    else if (blocker?.state === 'withdrawing') this.lanes.set(blocker.botConfigId, blocker.done);
    return { ...message, text, ...(attachments.length ? { attachments } : {}), parts };
  }
  scheduleWithdrawal(entry) {
    if (entry.state !== 'withdrawing' || this.requests.get(entry.requestId) !== entry) return;
    entry.receiptTimer = this.setTimer(async () => {
      entry.receiptTimer = undefined;
      try {
        const receipt = await this.targets.get({ requestKey: `wx-${entry.requestId}` });
        if (entry.state !== 'withdrawing' || this.requests.get(entry.requestId) !== entry) return;
        if (receipt?.found === true && receipt.requestKey === `wx-${entry.requestId}` &&
          matchesTarget(receipt, entry) && receipt.status === 'cancelled' && receipt.settled === true) {
          entry.state = 'superseded'; entry.finish();
          try { await this.rejectInbound(entry.requestId, 'REQUEST_SUPERSEDED'); } catch {}
          return;
        }
      } catch (error) {
        if (['PERMISSION_DENIED', 'UNSUPPORTED_CAPABILITY', 'INVALID_PARAMS'].includes(error.code)) return;
        // Wait for reliable withdrawal; never duplicate possibly running work.
      }
      this.scheduleWithdrawal(entry);
    }, [1000, 5000, 15000][Math.min(entry.withdrawalPoll = (entry.withdrawalPoll ?? -1) + 1, 2)]);
    entry.receiptTimer?.unref?.();
  }
  async receiveNow(message) {
    const bot = this.routes.get(message.botConfigId);
    if (!bot?.enabled || typeof message.requestId !== 'string' ||
        typeof message.text !== 'string' || !message.text.trim() || message.text.length > 16000) {
      await this.rejectInbound(message.requestId, 'INVALID_INPUT'); return;
    }
    if (this.requests.has(message.requestId)) return;
    const generation = this.generations.get(message.botConfigId) ?? 0;
    if (message.generation < generation) { await this.rejectInbound(message.requestId, 'STALE_CONNECTION'); return; }
    if (message.generation > generation) this.cancelBot(message.botConfigId, message.generation, false);
    for (const [id, old] of this.requests) if (this.now() - old.createdAt > 30 * 60000 &&
      old.state !== 'withdrawing' && !(old.state === 'accepted' && old.replyKey !== undefined)) { old.state = 'expired'; old.finish?.(); this.requests.delete(id); }
    if (this.requests.size >= 256) { await this.rejectInbound(message.requestId, 'INBOX_FULL'); return; }
    const receiveEpoch = this.resetEpoch, botEpoch = this.inboundEpochs.get(message.botConfigId);
    message = await this.replaceFailed(message);
    const currentRoute = this.routes.get(message.botConfigId);
    if (receiveEpoch !== this.resetEpoch || botEpoch !== this.inboundEpochs.get(message.botConfigId) ||
      !currentRoute?.enabled || currentRoute.companionId !== bot.companionId || this.generations.get(message.botConfigId) !== message.generation) {
      await this.rejectInbound(message.requestId, 'BINDING_CHANGED'); return;
    }
    const execution = botExecution(bot, this.defaults);
    if (botProjectMode(bot, this.defaults) && !execution) { await this.rejectInbound(message.requestId, 'INVALID_PARAMS'); return; }
    const entry = { ...message, execution, companionId: bot.companionId, createdAt: this.now(), state: 'queued' };
    if (execution?.quiet) {
      entry.permissionGrant = this.quietGrant(bot.id, execution);
      entry.quietTitle = '微信 · ' + bot.name;
    }
    this.requests.set(message.requestId, entry);
    const previous = this.lanes.get(entry.botConfigId);
    entry.done = new Promise(resolve => { entry.finish = () => {
      if (entry.receiptTimer !== undefined) this.clearTimer(entry.receiptTimer);
      if (entry.retryTimer !== undefined) this.clearTimer(entry.retryTimer);
      entry.retryTimer = undefined; entry.nextRetryAt = undefined;
      entry.receiptTimer = undefined; entry.monitorReceipt = false;
      entry.attachments = undefined; entry.parts = undefined;
      if (this.current.get(entry.botConfigId) === entry.requestId) this.current.delete(entry.botConfigId);
      if (this.lanes.get(entry.botConfigId) === entry.done) this.lanes.delete(entry.botConfigId); resolve();
    }; });
    this.lanes.set(entry.botConfigId, entry.done);
    const start = entry.start = async () => {
      const route = this.routes.get(entry.botConfigId);
      if (!['queued', 'retry_wait'].includes(entry.state) || !route?.enabled || route.companionId !== entry.companionId) fail('BINDING_CHANGED', '绑定已改变，不能派发旧消息。');
      if (this.now() - entry.createdAt > 30 * 60000) fail('REQUEST_EXPIRED', '微信请求已过期。');
      this.current.set(entry.botConfigId, entry.requestId); entry.state = 'dispatching'; return this.dispatch(entry);
    };
    entry.accepted = previous ? previous.then(start) : start();
    const handled = entry.accepted.catch(error => this.dispatchFailed(entry, error));
    if (!previous) await handled; else void handled.catch(() => {});
  }
  pendingRetries() {
    return [...this.requests.values()].filter(entry => ['retry_wait', 'withdrawing'].includes(entry.state)).map(entry => ({
      botConfigId: entry.botConfigId, attempt: entry.dispatchRetries, retryAt: entry.nextRetryAt,
      ...(entry.state === 'withdrawing' ? { withdrawing: true } : {}),
    }));
  }
  waitingQuietBots() {
    return [...this.current.values()].map(id => this.requests.get(id))
      .filter(entry => entry?.execution?.quiet && entry.interactions?.size)
      .map(entry => entry.botConfigId);
  }
  activeProjectSessionIds() {
    const ids = new Set();
    for (const entry of this.requests.values()) {
      if (entry?.execution && entry.sessionId && ['queued', 'dispatching', 'accepted', 'retry_wait', 'withdrawing'].includes(entry.state))
        ids.add(entry.sessionId);
    }
    return ids;
  }
  forgetProjectSession(sessionId) {
    for (const [key, value] of this.projectConversations) if (value?.id === sessionId) this.projectConversations.delete(key);
  }
  quietInteraction(sessionId, requestId, started) {
    if (typeof sessionId !== 'string' || typeof requestId !== 'string') return;
    const entry = [...this.current.values()].map(id => this.requests.get(id)).find(current =>
      current?.execution?.quiet && current.sendAttempted && current.sessionId === sessionId &&
      ['dispatching', 'accepted'].includes(current.state));
    if (!entry) return;
    if (!started) {
      entry.interactions?.delete(requestId);
      if (!entry.interactions?.size) entry.waitingNotified = false;
      return;
    }
    entry.interactions ??= new Set();
    if (entry.interactions.has(requestId)) return;
    entry.interactions.add(requestId);
  }
  async revealQuietTask(entry) {
    if (!entry.execution?.quiet || !entry.sessionId || typeof this.tasks?.setHidden !== 'function') return false;
    try {
      const caps = await this.tasks.capabilities?.({});
      if (caps?.hiddenTasks !== true || !Array.isArray(caps.operations) || !caps.operations.includes('setHidden')) return false;
      await this.tasks.setHidden({ taskId: entry.sessionId, hidden: false });
      this.forgetProjectSession(entry.sessionId);
      return true;
    } catch { return false; }
  }
  async reportIssue(entry, issue, detail = {}) {
    const quiet = entry.execution?.quiet === true;
    if (issue === 'waiting' && !quiet) return false;
    try {
      if (typeof this.notifyIssue === 'function')
        return await this.notifyIssue(entry.botConfigId, issue, { ...detail, quiet });
      if (!quiet) return false;
      return await this.notifyQuietIssue(entry.botConfigId, issue);
    } catch { return false; } // Notification failure must not affect dispatch or WeChat delivery.
  }
  async dispatchFailed(entry, error) {
    if (['cancelled', 'superseded', 'withdrawing'].includes(entry.state) || this.requests.get(entry.requestId) !== entry) return;
    const route = this.routes.get(entry.botConfigId);
    if (!route?.enabled || route.companionId !== entry.companionId) error = { code: 'BINDING_CHANGED' };
    const retry = entry.dispatchRetries ?? 0, delay = DISPATCH_RETRY_DELAYS[retry];
    if (delay !== undefined && !NON_RETRYABLE_DISPATCH.has(error.code)) {
      if (this.now() + delay < entry.createdAt + 30 * 60000) {
        entry.state = 'retry_wait'; entry.dispatchRetries = retry + 1; entry.nextRetryAt = this.now() + delay;
        entry.retryTimer = this.setTimer(() => this.serializeInbound(entry.botConfigId, () => {
          if (entry.state !== 'retry_wait' || this.requests.get(entry.requestId) !== entry) return;
          entry.retryTimer = undefined; entry.nextRetryAt = undefined;
          entry.accepted = entry.start();
          return entry.accepted.catch(nextError => this.dispatchFailed(entry, nextError));
        }), delay);
        entry.retryTimer?.unref?.(); return;
      }
      error = { code: 'REQUEST_EXPIRED' };
    }
    entry.state = error.code === 'DELIVERY_UNCERTAIN' ? 'uncertain' : 'rejected';
    const code = retry === 2 && !NON_RETRYABLE_DISPATCH.has(error.code)
      ? (error.code === 'DELIVERY_UNCERTAIN' ? 'DISPATCH_DELIVERY_UNCERTAIN' : 'DISPATCH_RETRY_EXHAUSTED')
      : error.code ?? 'DISPATCH_FAILED';
    try { await this.rejectInbound(entry.requestId, code); } catch { /* Locally closed even if Node is unavailable. */ }
    finally { entry.finish(); }
    if (code !== 'BINDING_CHANGED') await this.reportIssue(entry, 'dispatch', { code });
  }
  async dispatch(entry) {
    await this.beforeDispatch(entry);
    if (entry.execution) return this.dispatchProject(entry);
    const caps = await this.targets.capabilities({});
    if (caps?.delegation?.execution !== true) fail('UNSUPPORTED_CAPABILITY', '宿主没有可执行的伙伴委派接口，请检查 Cindy 版本与授权。');
    if (entry.attachments?.length) {
      const messageCaps = await this.tasks?.capabilities?.({});
      if (!messageCaps?.messageAttachments?.kinds?.includes('image'))
        fail('UNSUPPORTED_CAPABILITY', '当前 Cindy 不支持向伙伴交接图片，请更新宿主后重新发送。');
    }
    const target = { kind: 'bot', id: entry.companionId };
    await this.targets.resolve({ target });
    const requestKey = `wx-${entry.requestId}`;
    const route = this.routes.get(entry.botConfigId);
    if (entry.state !== 'dispatching' || !route?.enabled || route.companionId !== entry.companionId) fail('BINDING_CHANGED', '绑定已改变，不能派发旧消息。');
    entry.sendAttempted = true;
    const receipt = await this.targets.send({ target, requestKey, text: entry.text, delivery: 'queue',
      ...(entry.attachments?.length ? { attachments: entry.attachments } : {}),
      delegation: { task: '处理本次微信用户消息，并且仅将本次回答通过微信伙伴 reply_to_wechat 交回原消息渠道；遵守主人的原有权限与限制。' } });
    if (receipt?.accepted !== true || !receipt.taskId) fail('DELIVERY_UNCERTAIN', '伙伴未返回明确的受理回执，请在 Cindy 中查看。');
    if (entry.state !== 'dispatching') fail('BINDING_CHANGED', '派发期间请求已失效，不能回传旧回复。');
    entry.sessionId = receipt.taskId; entry.state = 'accepted';
    this.bindSession(entry.botConfigId, entry.companionId, receipt.taskId);
    entry.attachments = undefined; entry.parts = undefined;
    entry.requestKey = requestKey; entry.executionId = receipt.executionId;
    if (caps.delegation.receiptQuery === true && caps.delegation.settled === true && typeof this.targets.get === 'function') {
      entry.monitorReceipt = true; entry.receiptPoll = 0; this.scheduleReceipt(entry);
    }
    return receipt;
  }
  async dispatchProject(entry) {
    if (!entry.execution.project || !entry.execution.route) fail('INVALID_PARAMS', '请在插件设置中选择项目、模型与推理档位。');
    const caps = await this.tasks?.capabilities?.({});
    if (entry.execution.quiet) return this.dispatchQuietProject(entry, caps);
    if (!caps?.messageContext) fail('UNSUPPORTED_CAPABILITY', '当前 Cindy 不支持项目消息上下文，请更新后重试。');
    const key = JSON.stringify([entry.botConfigId, entry.peerId, entry.execution]);
    const previous = this.projectConversations.get(key);
    entry.dispatchTarget ??= previous && this.now() - previous.at < (entry.execution.sessionHours ?? 2) * 3600000
      ? { kind: 'task', id: previous.id } : { kind: 'project', id: entry.execution.project };
    const target = entry.dispatchTarget;
    if (target.kind === 'project' && entry.execution.permissionMode && !caps.createPermissionMode) fail('UNSUPPORTED_CAPABILITY', '当前 Cindy 不支持设置新任务权限，请更新后重试。');
    await this.targets.resolve({ target });
    if (entry.attachments?.length && !(await this.tasks?.capabilities?.({}))?.messageAttachments?.kinds?.includes('image'))
      fail('UNSUPPORTED_CAPABILITY', '当前 Cindy 不支持项目任务接收图片。');
    if (entry.state !== 'dispatching') fail('BINDING_CHANGED', '请求已失效。');
    entry.sendAttempted = true;
    const receipt = await this.targets.send({ target, requestKey: `wx-${entry.requestId}`, text: entry.text,
      ...(target.kind === 'project' ? { route: entry.execution.route,
        ...(entry.execution.permissionMode ? { permissionMode: entry.execution.permissionMode } : {}) } : {}),
      title: '微信 · ' + entry.botConfigId,
      delivery: 'queue', ...(entry.attachments?.length ? { attachments: entry.attachments } : {}) });
    if (receipt?.accepted !== true || !receipt.taskId) fail('DELIVERY_UNCERTAIN', '项目任务未返回明确受理回执，请在 Cindy 检查。');
    this.projectConversations.set(key, { id: receipt.taskId, at: this.now() });
    await this.onProjectSession(receipt.taskId);
    if (entry.state !== 'dispatching') fail('BINDING_CHANGED', '请求已失效。');
    entry.sessionId = receipt.taskId; entry.state = 'accepted';
    this.bindSession(entry.botConfigId, entry.companionId, receipt.taskId);
    entry.attachments = undefined; entry.parts = undefined;
    entry.requestKey = `wx-${entry.requestId}`;
    if (typeof this.targets.get === 'function') {
      entry.monitorReceipt = true; entry.receiptPoll = 0; this.scheduleReceipt(entry);
    }
    return receipt;
  }
  async dispatchQuietProject(entry, caps) {
    if (!supportsQuiet(caps)) fail('QUIET_UNAVAILABLE', '当前 Cindy 不支持创建 IM 后台任务，请关闭静默运行。');
    if (entry.attachments?.length && !caps.messageAttachments?.kinds?.includes('image'))
      fail('UNSUPPORTED_CAPABILITY', '当前 Cindy 不支持后台任务接收图片。');
    const execution = entry.execution, requestKey = `wx-${entry.requestId}`;
    const key = JSON.stringify([entry.botConfigId, entry.peerId, execution, entry.permissionGrant]);
    const assertCurrent = () => {
      if (entry.state !== 'dispatching') fail('BINDING_CHANGED', '请求已失效。');
    };
    if (!entry.quietTask) {
      const previous = this.projectConversations.get(key);
      if (previous && this.now() - previous.at < execution.sessionHours * 3600000) {
        try {
          const task = await this.tasks.get({ taskId: previous.id });
          if (task?.status === 'active' && task.hidden === true && task.revision === previous.revision) entry.quietTask = task;
        } catch (error) {
          if (error.code !== 'TASK_NOT_FOUND') throw error;
        }
      }
      if (!entry.quietTask) {
        entry.imProject ??= await quietProject(this.tasks, execution.project);
        assertCurrent();
        entry.quietTask = await this.tasks.create({
          requestKey: `${requestKey}-task`, title: entry.quietTitle,
          hidden: true, imProject: entry.imProject,
          imOverride: { route: execution.route, permissionMode: execution.permissionMode,
            ...(entry.permissionGrant ? { permissionGrant: entry.permissionGrant } : {}) },
        });
      }
    }
    const task = entry.quietTask;
    assertCurrent();
    if (task?.hidden !== true || !task.taskId || !Number.isInteger(task.revision))
      fail('TARGET_NOT_HIDDEN', '未取得后台任务，微信消息尚未投递。');
    if (!entry.sendAttempted) {
      await this.onProjectSession(task.taskId);
      const current = await this.tasks.get({ taskId: task.taskId });
      assertCurrent();
      if (current.hidden !== true) fail('TARGET_NOT_HIDDEN', '任务已显示到任务列表，请在微信重新发送。');
      if (current.status !== 'active' || current.revision !== task.revision)
        fail('REVISION_CONFLICT', '任务设置已改变，请在微信重新发送。');
    }
    entry.sessionId = task.taskId;
    entry.sendAttempted = true;
    const run = await this.tasks.send({ taskId: task.taskId, expectedRevision: task.revision, requestKey, text: entry.text,
      ...(entry.attachments?.length ? { attachments: entry.attachments } : {}) });
    assertCurrent();
    if (run?.taskId !== task.taskId || !run.runId) fail('DELIVERY_UNCERTAIN', '后台任务未返回受理回执。');
    entry.state = 'accepted';
    entry.runId = run.runId;
    entry.requestKey = requestKey;
    this.bindSession(entry.botConfigId, entry.companionId, task.taskId);
    this.projectConversations.set(key, { id: task.taskId, revision: task.revision, at: this.now() });
    entry.attachments = undefined; entry.parts = undefined;
    entry.monitorReceipt = true; entry.receiptPoll = 0;
    this.scheduleReceipt(entry);
    return run;
  }
  receiptActive(entry) {
    return entry.monitorReceipt && entry.state === 'accepted' && this.requests.get(entry.requestId) === entry &&
      this.current.get(entry.botConfigId) === entry.requestId;
  }
  scheduleReceipt(entry) {
    if (!this.receiptActive(entry)) return;
    const delay = [1000, 5000, 15000][Math.min(entry.receiptPoll++, 2)];
    entry.receiptTimer = this.setTimer(() => { entry.receiptTimer = undefined; return this.pollReceipt(entry); }, delay);
    entry.receiptTimer?.unref?.();
  }
  async closeUnreplied(entry, state, code) {
    // Reserve replyKey synchronously before any image read/send. A terminal receipt
    // must never cancel a reply already being prepared or sent.
    if (!this.receiptActive(entry) || entry.replyKey !== undefined) return;
    entry.state = state; entry.finish();
    try { await this.rejectInbound(entry.requestId, code); } catch { /* Closed locally; never claim delivery. */ }
    const revealed = await this.revealQuietTask(entry);
    await this.reportIssue(entry, 'unreplied', { code, revealed });
  }
  async pollReceipt(entry) {
    if (!this.receiptActive(entry)) return;
    if (this.now() - entry.createdAt > 30 * 60000 && entry.replyKey === undefined) {
      await this.closeUnreplied(entry, 'expired', 'REQUEST_EXPIRED'); return;
    }
    try {
      if (entry.runId) {
        const run = await this.tasks.getRun({ runId: entry.runId });
        const code = Object.hasOwn(taskTerminal, run?.status) && taskTerminal[run.status];
        if (run?.runId === entry.runId && run.taskId === entry.sessionId && code)
          await this.closeUnreplied(entry, 'settled', code);
        else if (this.receiptActive(entry) && entry.interactions?.size && !entry.waitingNotified)
          entry.waitingNotified = await this.reportIssue(entry, 'waiting');
        this.scheduleReceipt(entry); return;
      }
      const receipt = await this.targets.get({ requestKey: entry.requestKey });
      if (!this.receiptActive(entry)) return;
      if (receipt?.found === true && receipt.requestKey === entry.requestKey && receipt.taskId === entry.sessionId &&
          matchesTarget(receipt, entry) &&
          (!entry.executionId || receipt.executionId === entry.executionId)) {
        if (receipt.settled !== true) { this.scheduleReceipt(entry); return; }
        let code = 'ENDED_WITHOUT_REPLY';
        switch (receipt.result?.outcome) {
          case 'completed': code = 'COMPLETED_WITHOUT_REPLY'; break;
          case 'failed': code = 'FAILED_WITHOUT_REPLY'; break;
          case 'cancelled': code = 'CANCELLED_WITHOUT_REPLY'; break;
          case 'interrupted': code = 'INTERRUPTED_WITHOUT_REPLY'; break;
        }
        await this.closeUnreplied(entry, 'settled', code);
      }
    } catch (error) {
      // Revoked/unsupported access is not retried to trigger another permission prompt.
      if (['PERMISSION_DENIED', 'UNSUPPORTED_CAPABILITY', 'INVALID_PARAMS'].includes(error.code)) entry.monitorReceipt = false;
      // Unknown, missing and failed queries remain unconfirmed; no reply or redispatch.
    }
    this.scheduleReceipt(entry);
  }
  async reply(requestId, text = '', sessionId, callContext, attachmentRefs = []) {
    if (requestId === undefined) {
      if (!sessionId) fail('WRONG_COMPANION', '回传必须带有宿主校验的伙伴会话身份。');
      const callId = callContext?.callId;
      const deny = (code, message) => { this.rememberReplyCall(callId, { sessionId, errorCode: code, message }); fail(code, message); };
      const previous = callId && this.replyCalls.get(callId);
      if (previous) {
        if (previous.sessionId !== sessionId) fail('WRONG_COMPANION', '不能更换同一调用的伙伴身份。');
        if (previous.errorCode) fail(previous.errorCode, previous.message);
        requestId = previous.requestId;
      } else {
        const bindings = [...this.routes.values()].filter(bot => {
          if (!bot.enabled) return false;
          const active = this.requests.get(this.current.get(bot.id));
          if (active?.companionId === bot.companionId && active.sessionId) return active.sessionId === sessionId;
          const bound = this.bindingSessions.get(bot.id);
          return bound?.companionId === bot.companionId && bound.sessionId === sessionId;
        });
        if (bindings.length > 1) deny('AMBIGUOUS_REQUEST', '伙伴身份对应多组绑定，不能猜测回传目标。');
        if (!bindings.length) deny('WRONG_COMPANION', '没有与宿主伙伴身份匹配的有效绑定。');
        requestId = this.current.get(bindings[0].id);
        const current = this.requests.get(requestId);
        if (!current || !['dispatching', 'accepted'].includes(current.state))
          deny('NO_CURRENT_REQUEST', '这位伙伴没有当前有效的微信请求。主人要求主动发送时请用 send_to_wechat；绑定说明和确认不要发到微信。');
        this.rememberReplyCall(callId, { sessionId, requestId });
      }
    } else if (typeof requestId !== 'string' || !requestId) fail('INVALID_REPLY', 'request_id 须省略或使用原请求编号。');
    const entry = this.requests.get(requestId);
    if (!entry || this.now() - entry.createdAt > 30 * 60000) fail('REQUEST_EXPIRED', '请求不存在或已过期，请让微信用户重新发送。');
    if (['superseded', 'withdrawing'].includes(entry.state)) fail('REQUEST_SUPERSEDED', '这条请求已由用户的新消息替换或合并，不能回传旧回复。');
    if (entry.state === 'settled') fail('REQUEST_SETTLED', '伙伴已结束本次请求但未回传，不能补发旧回复，请让微信用户重新发送。');
    const bot = this.routes.get(entry.botConfigId);
    if (!bot?.enabled || bot.companionId !== entry.companionId) fail('BINDING_CHANGED', '原绑定已经停用或改变，不能回传旧回复。');
    if (entry.replyKey === undefined && this.current.get(entry.botConfigId) !== requestId) fail('REQUEST_NOT_CURRENT', '只能回传这组 Bot 当前正在处理的微信请求。');
    await entry.accepted;
    if (!sessionId || sessionId !== entry.sessionId) fail('WRONG_COMPANION', '只有接收这条微信消息的伙伴能回传答案。');
    if (typeof text !== 'string' || text.length > 8000 || !Array.isArray(attachmentRefs) || attachmentRefs.length > 4 ||
        attachmentRefs.some(ref => typeof ref !== 'string' || !/^[a-f0-9]{64}$/.test(ref)) || (!text.trim() && !attachmentRefs.length))
      fail('INVALID_REPLY', '回复须包含文字或通过顶层 attachments 交接的 1–4 张图片，文字最多 8000 字符。');
    const replyKey = JSON.stringify([text, attachmentRefs]);
    if (entry.replyKey !== undefined) {
      if (entry.replyKey !== replyKey) fail('REPLY_CONFLICT', '这条请求已经使用了不同的回复，不能再次发送。');
      return entry.replyPromise;
    }
    if (entry.state !== 'accepted') fail('DELIVERY_UNCERTAIN', '请求没有确定的受理状态，不能发送。');
    entry.replyKey = replyKey; let submitted = false;
    entry.replyPromise = (async () => {
      const images = attachmentRefs.length ? await this.readImages(attachmentRefs) : [];
      const route = this.routes.get(entry.botConfigId);
      if (entry.state !== 'accepted' || !route?.enabled || route.companionId !== entry.companionId || this.current.get(entry.botConfigId) !== requestId)
        fail('BINDING_CHANGED', '读取图片期间绑定已改变，不能发送旧回复。');
      submitted = true;
      return this.nodeReply({ requestId, text, generation: entry.generation, ...(images.length ? { images } : {}) }, callContext);
    })();
    try { const result = await entry.replyPromise; entry.state = 'sent'; entry.finish(); return result; }
    catch (error) {
      if (!submitted && entry.state === 'accepted') { entry.replyKey = undefined; entry.replyPromise = undefined; }
      else {
        entry.state = error.code === 'IMAGE_UPLOAD_FAILED' ? 'rejected' : 'uncertain'; entry.finish();
        void this.reportIssue(entry, error.code === 'IMAGE_UPLOAD_FAILED' ? 'unreplied' : 'reply', { code: error.code });
      }
      throw error;
    }
  }
  async send({ id, peer_id: peerId, text = '', attachments = [] }, sessionId, callContext, prepareSend) {
    if (!sessionId || !callContext?.callId) fail('WRONG_COMPANION', '发送需要宿主校验的会话和工具调用身份。');
    if (typeof text !== 'string' || text.length > 8000 || !Array.isArray(attachments) || attachments.length > 4 ||
        attachments.some(ref => typeof ref !== 'string' || !/^[a-f0-9]{64}$/.test(ref)) || (!text.trim() && !attachments.length))
      fail('INVALID_REPLY', '发送须包含文字或通过顶层 attachments 交接的 1–4 张图片，文字最多 8000 字符。');
    const key = JSON.stringify([sessionId, id, peerId, text, attachments]);
    const previous = this.sendCalls.get(callContext.callId);
    if (previous) {
      if (previous.key !== key) fail('REPLY_CONFLICT', '同一发送调用不能改变目标或内容。');
      return previous.promise;
    }
    const bound = [...this.routes.values()].filter(bot => {
      const binding = this.bindingSessions.get(bot.id);
      return bot.enabled && binding?.companionId === bot.companionId && binding.sessionId === sessionId;
    });
    if (bound.length > 1) fail('AMBIGUOUS_REQUEST', '伙伴身份对应多组绑定，不能猜测发送目标。');
    const bot = id === undefined ? bound[0] : this.routes.get(id);
    if (!bot?.enabled) fail('BOT_NOT_AVAILABLE', '请用 list_bindings 选择已启用的 Bot，并在桌面任务中指定 id；伙伴可省略 id。');
    if (bound.length && bound[0].id !== bot.id) fail('WRONG_COMPANION', '伙伴只能主动发送到自己绑定的微信 Bot。');
    const companionId = bot.companionId;
    const promise = (async () => {
      // Pin the known peer and connection before any asynchronous image reads.
      const request = await prepareSend({ id: bot.id, companionId, sendId: crypto.randomUUID(), ...(peerId !== undefined ? { peerId } : {}) }, callContext);
      const images = attachments.length ? await this.readImages(attachments) : [];
      const route = this.routes.get(bot.id);
      if (!route?.enabled || route.companionId !== companionId) fail('BINDING_CHANGED', '准备消息期间绑定已改变，请重新选择发送目标。');
      return this.nodeReply({ ...request, text, ...(images.length ? { images } : {}) }, callContext);
    })();
    this.sendCalls.set(callContext.callId, { key, promise });
    if (this.sendCalls.size > 512) this.sendCalls.delete(this.sendCalls.keys().next().value);
    return promise;
  }
}
