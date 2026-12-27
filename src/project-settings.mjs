import { fail } from './core.mjs';
import { DEFAULT_ARCHIVE_DAYS, MIN_ARCHIVE_DAYS, MAX_ARCHIVE_DAYS } from './project-sessions.mjs';
export const executionReady = value => !!value?.project?.trim() && !!value?.route;
export const supportsQuiet = caps => caps?.hiddenTasks === true && caps.imProjects === true && caps.imProjectOverrides === true;
const comparablePath = path => /^[a-z]:[\\/]|^\\\\/i.test(path)
  ? path.replaceAll('\\', '/').replace(/\/+$/, '').toLowerCase() : path.replace(/\/+$/, '');
export async function quietProject(tasks, project) {
  const { projects } = await tasks.imProjects({});
  const selected = projects.find(item => item.directory && comparablePath(item.directory) === comparablePath(project));
  if (!selected) fail('QUIET_PROJECT_UNAVAILABLE', '此目录尚未出现在 Cindy 的 IM 项目列表中，请先登记该项目。');
  return selected.id;
}
export function botExecution(bot, defaults) {
  if (bot.mode === 'companion') return undefined;
  const value = { project: bot.execution?.project || defaults?.project || '', route: bot.execution?.route || defaults?.route || null,
    sessionHours: defaults?.sessionHours ?? 2, permissionMode: defaults?.permissionMode ?? 'bypassPermissions',
    ...(bot.quiet === true ? { quiet: true } : {}) };
  return executionReady(value) ? value : undefined;
}
export const botProjectMode = (bot, defaults) => bot.mode === 'project' || (!bot.mode && executionReady(defaults));
export const archiveDaysOf = execution => {
  const value = execution?.archiveDays;
  return Number.isInteger(value) && value >= MIN_ARCHIVE_DAYS && value <= MAX_ARCHIVE_DAYS ? value : DEFAULT_ARCHIVE_DAYS;
};

export function projectSettings(value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'object' || Array.isArray(value) || typeof value.project !== 'string' ||
      value.project.length > 2000 || value.project.includes('\0'))
    fail('INVALID_CONFIG', '请选择有效的默认项目。');
  const sessionHours = value.sessionHours ?? 2;
  if (!Number.isInteger(sessionHours) || sessionHours < 1 || sessionHours > 24) fail('INVALID_CONFIG', '会话时限须为 1–24 小时。');
  const archiveDays = value.archiveDays === undefined ? DEFAULT_ARCHIVE_DAYS : value.archiveDays;
  if (!Number.isInteger(archiveDays) || archiveDays < MIN_ARCHIVE_DAYS || archiveDays > MAX_ARCHIVE_DAYS)
    fail('INVALID_CONFIG', `自动归档天数须为 ${MIN_ARCHIVE_DAYS}–${MAX_ARCHIVE_DAYS} 天。`);
  const options = {
    ...(value.sessionHours !== undefined ? { sessionHours } : {}),
    ...(value.archiveDays !== undefined ? { archiveDays } : {}),
    ...(value.permissionMode ? { permissionMode: value.permissionMode } : {}),
  };
  if (value.permissionMode && !['ask','auto','bypassPermissions'].includes(value.permissionMode)) fail('INVALID_CONFIG', '无效权限。');
  const r = value.route;
  if (r === undefined || r === null) return { project: value.project.trim(), route: null, ...options };
  const validText = (text, max) => typeof text === 'string' && text.trim().length > 0 && text.length <= max;
  if (!r || typeof r !== 'object' || Array.isArray(r) ||
      !['cc', 'codex', 'pi', 'acp'].includes(r.agentKind) ||
      !validText(r.providerId, 128) ||
      (r.agentKind === 'acp' && (!r.providerId.startsWith('acp-plugin:') || r.fastMode !== false)) ||
      !validText(r.model, 256) ||
      typeof r.effort !== 'string' || r.effort.length > 32 ||
      ![true, false, 'ultrafast'].includes(r.fastMode) ||
      (r.modelGroup !== undefined && !validText(r.modelGroup, 128)) ||
      r.agentDeviceId)
    fail('INVALID_CONFIG', '请通过模型选择器选择本机模型、插件引擎或智能路由。');
  return { project: value.project, ...options, route: { agentKind: r.agentKind, providerId: r.providerId,
    model: r.model, effort: r.effort, fastMode: r.fastMode,
    ...(r.modelGroup !== undefined ? { modelGroup: r.modelGroup } : {}) } };
}
