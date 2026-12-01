import { execFile } from 'node:child_process';
import path from 'node:path';

const gitCache = new Map();
const validNumber = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const percent = value => validNumber(value) ? Math.min(100, Math.round(value)) : null;
const clean = value => typeof value === 'string'
  ? [...value.replace(/[\p{Cc}\p{Cf}]/gu, '').trim()].slice(0, 96).join('') : '';
function tokens(value) {
  if (!validNumber(value)) return null;
  for (const [unit, scale] of [['B', 1e9], ['M', 1e6], ['K', 1e3]]) {
    if (value >= scale) return (value / scale).toFixed(1).replace(/\.0$/, '') + unit;
  }
  return String(Math.round(value));
}
function withUnit(value, unit) {
  const formatted = tokens(value);
  return formatted === null ? null : `${formatted} ${unit}`;
}
function segment(value, color) {
  const label = clean(value);
  return label ? { type: 'text', props: { color }, children: [label] } : null;
}

// Git is not in the host snapshot. Read only the displayed local workspace, with a
// short timeout and cache. No shell, remote requests or per-second Git process.
function gitInfo(cwd, kind) {
  if (typeof cwd !== 'string' || !path.isAbsolute(cwd) || /[\p{Cc}]/u.test(cwd)) return Promise.resolve(null);
  const key = `${kind}:${cwd}`;
  const previous = gitCache.get(key);
  if (previous && Date.now() - previous.at < 5000) return previous.result;
  const args = kind === 'branch' ? ['symbolic-ref', '--quiet', '--short', 'HEAD'] : ['rev-parse', '--show-toplevel'];
  const env = { ...process.env, GIT_OPTIONAL_LOCKS: '0' };
  for (const name of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR', 'GIT_INDEX_FILE']) delete env[name];
  const result = new Promise(resolve => {
    execFile('git', ['-C', cwd, ...args], { env, timeout: 250, maxBuffer: 4096, windowsHide: true },
      (error, stdout) => resolve(error ? null : clean(kind === 'project' ? path.basename(stdout.trim()) : stdout.trim())));
  });
  gitCache.set(key, { at: Date.now(), result });
  if (gitCache.size > 64) gitCache.delete(gitCache.keys().next().value);
  return result;
}

function limitText(account, minutes, label) {
  // The host provides the Codex account's actual windows. Do not guess that an
  // arbitrary primary or secondary limit is a five-hour or weekly allowance.
  const snapshot = Array.isArray(account?.rate_limits) ? account.rate_limits.find(row => row?.limit_id === 'codex') : null;
  const window = [snapshot?.primary_limit, snapshot?.secondary_limit]
    .find(row => row?.window_minutes === minutes && validNumber(row.used_percent));
  return window ? `${label} ${Math.max(0, Math.round(100 - window.used_percent))}% left` : null;
}

export async function hostStatusTree(state) {
  const selected = state?.config?.statusline_items;
  if (!Array.isArray(selected)) return null;
  const thread = state?.thread ?? {};
  const model = thread.model ?? {};
  const usage = thread.usage ?? {};
  const context = usage.context ?? {};
  const total = usage.total ?? {};
  const cost = usage.cost ?? {};
  const approval = thread.approval;
  const cwd = thread.workspace?.cwd;
  const used = percent(context.used_percentage);
  // Same blended total as Codex v0.172.0: uncached input + output, NOT context size.
  const blended = [total.total_input_tokens, total.cache_read_input_tokens, total.output_tokens].every(validNumber) &&
    total.cache_read_input_tokens <= total.total_input_tokens
    ? total.total_input_tokens - total.cache_read_input_tokens + total.output_tokens : null;
  const modelName = clean(model.display_name);
  const reasoning = clean(model.reasoning_level);
  const tier = clean(model.service_tier_display_name);
  const [branch, project] = await Promise.all([
    selected.includes('git-branch') ? gitInfo(cwd, 'branch') : null,
    selected.includes('project-name') ? gitInfo(cwd, 'project') : null,
  ]);
  const values = new Map([
    ['model', [modelName, 'status-model']],
    ['model-with-reasoning', [modelName && [modelName, reasoning, tier.toLowerCase()].filter(Boolean).join(' '), 'status-model']],
    ['reasoning', [reasoning, 'status-model']],
    ['thread-name', [thread.name, 'status-thread']],
    ['thread-title', [thread.name, 'status-thread']],
    ['thread-id', [thread.id, 'status-thread']],
    ['current-dir', [cwd, 'status-path']],
    ['project-name', [project, 'status-path']],
    ['git-branch', [branch, 'status-branch']],
    ['run-state', [({ starting: 'Starting', ready: 'Ready', working: 'Working', waiting: 'Waiting', thinking: 'Thinking' })[thread.agent?.state], 'status-state']],
    ['approval-mode', [approval?.policy === 'on-request' ? (approval.reviewer === 'auto-review' ? 'Approve for me' : 'Ask for approval') : approval?.policy, 'status-mode']],
    ['permissions', [thread.permissions?.display_name, 'status-mode']],
    ['context-remaining', [used === null ? null : `Context ${100 - used}% left`, 'status-usage']],
    ['context-used', [used === null ? null : `Context ${used}% used`, 'status-usage']],
    ['context-window-size', [withUnit(context.context_window_size, 'window'), 'status-usage']],
    ['used-tokens', [withUnit(blended, 'used'), 'status-usage']],
    ['total-input-tokens', [withUnit(total.total_input_tokens, 'in'), 'status-usage']],
    ['total-output-tokens', [withUnit(total.output_tokens, 'out'), 'status-usage']],
    ['five-hour-limit', [limitText(state.account, 300, '5h'), 'status-limit']],
    ['weekly-limit', [limitText(state.account, 10080, 'weekly'), 'status-limit']],
    ['estimated-thread-cost', [validNumber(cost.total_cost_usd) ? `~$${cost.total_cost_usd.toFixed(3)}` : null, 'status-usage']],
    ['thread-credits', [validNumber(cost.total_credits) ? `${cost.total_credits} credits` : null, 'status-usage']],
    ['codex-version', [state.app?.cli_version, 'status-metadata']],
    ['provider', [model.provider && `provider: ${model.provider}`, 'status-metadata']],
    ['profile', [state.config.profile && `profile: ${state.config.profile}`, 'status-metadata']],
    ['fast-mode', [tier || ({ normal: 'Standard', fast: 'Fast', flex: 'Flex' })[model.service_tier], 'status-mode']],
    ['raw-output', [state.app?.display_mode === 'raw' ? 'raw output' : null, 'status-mode']],
    ['workspace-headline', [state.account?.workspace?.headline, 'status-metadata']],
  ]);
  // Preserve the selected order, omit unavailable data, and render the dedicated
  // task panel only once. Unsupported host-only items are deliberately omitted.
  const children = [];
  for (const key of new Set(selected)) {
    const value = values.get(key);
    const part = value && segment(...value);
    if (!part) continue;
    if (children.length) children.push(' · ');
    children.push(part);
  }
  return children.length ? { type: 'text', children } : null;
}
