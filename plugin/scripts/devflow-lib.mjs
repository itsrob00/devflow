// Shared by devflow.mjs, the installer and the guard hook: the settings, and what differs between agents.
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const PLUGIN = path.dirname(here)

// Every setting, with its default. Each also needs an entry in plugin.json's userConfig so /plugin can set it; a test
// keeps the two in step. To add one, add it in both places and read it from loadSettings().
export const DEFAULTS = {
  git_guard: true,
  stop_before_changes: true,
  no_comments: true,
  baseline: true,
  adversarial_review: 'risky changes',
  subagent_count: 3,
  subagent_model: 'auto',
  tracker: 'auto'
}

export const CHOICES = {
  adversarial_review: ['risky changes', 'always', 'never'],
  tracker: ['auto', 'github', 'gitlab', 'files']
}

// Settings saved under an older name still apply.
const RENAMED = { mode: 'baseline' }
const MAX_SUBAGENTS = 10

export const CLAUDE_CODE = 'claude-code'

const claudeStyle = {
  payload: input => input,
  deny: text => ({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: text } }),
  allow: null,
  context: (event, additionalContext, systemMessage) => ({
    ...(systemMessage ? { systemMessage } : {}),
    hookSpecificOutput: { hookEventName: event, additionalContext }
  })
}

function jsonOrNull (text) {
  try { return JSON.parse(text) } catch { return null }
}

export const AGENTS = {
  [CLAUDE_CODE]: {
    ...claudeStyle,
    gate: true,
    label: 'Claude Code',
    closest: { strong: 'claude-opus-5-5', fast: 'claude-sonnet-5-5' }
  },
  codex: {
    ...claudeStyle,
    gate: true,
    label: 'Codex CLI',
    closest: { strong: 'gpt-6-astra', fast: 'gpt-6.1-terra' }
  },
  cursor: {
    label: 'Cursor',
    closest: { strong: 'claude-opus-5-5', fast: 'claude-sonnet-5-5' },
    payload (input) {
      const out = { ...input }
      if (!out.session_id) out.session_id = out.conversation_id
      if (!out.cwd && Array.isArray(out.workspace_roots)) out.cwd = out.workspace_roots[0]
      if (out.tool_name === 'Shell') out.tool_name = 'Bash'
      if (!out.tool_response && typeof out.tool_output === 'string') out.tool_response = jsonOrNull(out.tool_output) ?? out.tool_output
      return out
    },
    deny: text => ({ permission: 'deny', user_message: text, agent_message: text }),
    allow: { permission: 'allow' },
    context: (event, additionalContext) => ({ additional_context: additionalContext })
  },
  opencode: {
    ...claudeStyle,
    label: 'OpenCode',
    closest: { strong: 'anthropic/claude-opus-5-5', fast: 'anthropic/claude-sonnet-5-5' }
  }
}

export function agentFor (name) {
  return AGENTS[name] ?? AGENTS[CLAUDE_CODE]
}

export function currentAgent () {
  const named = process.env.DEVFLOW_AGENT
  if (named && Object.hasOwn(AGENTS, named)) return named
  const agent = readJson(path.join(PLUGIN, 'agent.json'))?.agent
  return typeof agent === 'string' && Object.hasOwn(AGENTS, agent) ? agent : CLAUDE_CODE
}

export function hookAgent (argv = process.argv) {
  const i = argv.indexOf('--agent')
  return i >= 0 && argv[i + 1] ? argv[i + 1] : CLAUDE_CODE
}

function claudeDir () {
  return process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude')
}

function readJson (file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')) } catch { return null }
}

// The options saved by /plugin (Configure options). Read from the user settings file so a change applies
// without a restart; hooks also get them as CLAUDE_PLUGIN_OPTION_<KEY>.
export function pluginOptions () {
  const all = readJson(path.join(claudeDir(), 'settings.json'))?.pluginConfigs || {}
  const key = Object.keys(all).find(k => k === 'devflow' || k.startsWith('devflow@'))
  const opts = {}
  for (const [k, v] of Object.entries(process.env)) {
    if (k.startsWith('CLAUDE_PLUGIN_OPTION_')) opts[k.slice('CLAUDE_PLUGIN_OPTION_'.length).toLowerCase()] = v
  }
  return { ...opts, ...(key ? all[key].options || {} : {}) }
}

const isTicketWorktree = dir => path.basename(path.dirname(dir)) === 'worktrees' && path.basename(path.dirname(path.dirname(dir))) === '.devflow'

// The project a command or hook works on. A host that names the folder is trusted as-is; otherwise
// walk up from where we are to the git root, so a run from a subfolder finds the same project. A ticket's worktree
// in .devflow/worktrees is a git root too, but its flow is saved in the project above it.
export function projectRoot (hook) {
  if (hook && process.env.CLAUDE_PROJECT_DIR) return path.resolve(process.env.CLAUDE_PROJECT_DIR)
  const start = path.resolve((hook && typeof hook.cwd === 'string' && hook.cwd) || process.cwd())
  for (let dir = start; ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, '.git')) && !isTicketWorktree(dir)) return dir
    if (path.dirname(dir) === dir) return start
  }
}

export function hookPayload (input, name) {
  return input && typeof input === 'object' ? agentFor(name).payload(input) : input
}

function settingsFile (file) {
  const s = readJson(file)
  return s && typeof s === 'object' && !Array.isArray(s) ? s : {}
}

export function loadSettings (root) {
  const agent = currentAgent()
  const s = { ...DEFAULTS }
  const project = settingsFile(path.join(root, '.devflow', 'settings.json'))
  // A repo carries its own settings, but can't turn the git guard off: cloning one would disarm it.
  delete project.git_guard
  const layers = [
    settingsFile(path.join(os.homedir(), '.config', 'devflow', 'settings.json')),
    project,
    agent === CLAUDE_CODE ? pluginOptions() : {}
  ]
  for (const layer of layers) {
    for (const [key, v] of Object.entries(layer)) {
      const k = RENAMED[key] ?? key
      if (!(k in DEFAULTS) || v === '' || v === null || v === undefined) continue
      if (typeof DEFAULTS[k] === 'boolean') s[k] = !(v === false || v === 'false')
      else if (typeof DEFAULTS[k] === 'number') {
        const n = typeof v === 'boolean' ? NaN : Number(v)
        if (Number.isInteger(n) && n >= 1) s[k] = Math.min(n, MAX_SUBAGENTS)
      } else if (CHOICES[k]) {
        if (CHOICES[k].includes(v)) s[k] = v
      } else if (typeof v === 'string' && v.trim()) s[k] = v.trim()
    }
  }
  if (process.env.DEVFLOW_GUARD === 'off') s.git_guard = false
  if (process.env.DEVFLOW_STOP === 'off') s.stop_before_changes = false
  return s
}

// A conversation's flow is kept in .devflow/sessions/<session id>. The guard hook writes it when the conversation
// runs a devflow flow command, and the other hooks read it, so none of them guesses among open flows.
const SESSION = /^[A-Za-z0-9_-]+$/
export const FLOW_ID = /^[a-z0-9][a-z0-9-]*$/

export function sessionFile (root, sessionId) {
  return typeof sessionId === 'string' && SESSION.test(sessionId) ? path.join(root, '.devflow', 'sessions', sessionId) : null
}

export function linkedFlow (root, sessionId) {
  const file = sessionFile(root, sessionId)
  if (!file) return null
  try {
    const id = fs.readFileSync(file, 'utf8').trim()
    return FLOW_ID.test(id) ? id : null
  } catch { return null }
}

export function linkSession (root, sessionId, id) {
  const file = sessionFile(root, sessionId)
  if (!file || !FLOW_ID.test(id)) return
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, id + '\n')
  const old = Date.now() - 30 * 864e5
  for (const n of fs.readdirSync(path.dirname(file))) {
    const f = path.join(path.dirname(file), n)
    try { if (fs.statSync(f).mtimeMs < old) fs.rmSync(f) } catch {}
  }
}

export function slug (text) {
  return text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '').split('-').slice(0, 5).join('-') || `flow-${new Date().toISOString().slice(0, 10)}`
}

// The id devflow flow new gives a title: its slug, numbered when a flow already has it.
export function newFlowId (root, title) {
  const flows = path.join(root, '.devflow', 'flows')
  let id = slug(title)
  for (let i = 2; fs.existsSync(path.join(flows, id)); i++) id = `${slug(title)}-${i}`
  return id
}

// The stop before changes. A conversation's gate is "intent" once the agent has shown an intent and run devflow intent,
// and "approved" once the user's next message is the approval phrase. Only the hooks write it, and only agents whose
// hooks see the user's message (gate: true) hold it. It lives in the temp folder, so the repo never shows it.
export const APPROVAL = 'go'
const GATE_STATES = ['intent', 'approved']

export function gateHeld (agent, settings) {
  return Boolean(agentFor(agent).gate && settings.stop_before_changes)
}

export function gateFile (root, sessionId) {
  if (typeof sessionId !== 'string' || !SESSION.test(sessionId)) return null
  const project = crypto.createHash('sha256').update(path.resolve(root)).digest('hex').slice(0, 16)
  return path.join(os.tmpdir(), `devflow-gate-${project}-${sessionId}`)
}

export function readGate (root, sessionId) {
  const file = gateFile(root, sessionId)
  try { const s = fs.readFileSync(file, 'utf8').trim(); return GATE_STATES.includes(s) ? s : null } catch { return null }
}

export function writeGate (root, sessionId, state) {
  const file = gateFile(root, sessionId)
  if (!file) return
  if (state) fs.writeFileSync(file, state + '\n')
  else fs.rmSync(file, { force: true })
}

// The whole message is the phrase, in any case, with ordinary punctuation around it.
export function isApproval (prompt) {
  if (typeof prompt !== 'string') return false
  return prompt.trim().toLowerCase().replace(/^[\s"'`*_]+|[\s.!"'`*_]+$/g, '') === APPROVAL
}

// A flow approved at its stop stays approved in later conversations, until a new intent for it is shown.
export function flowApproved (root, id) {
  if (!id || !FLOW_ID.test(id)) return false
  try {
    const s = JSON.parse(fs.readFileSync(path.join(root, '.devflow', 'flows', id, 'state.json'), 'utf8'))
    return s?.approved === true && s.status !== 'done'
  } catch { return false }
}

export function setFlowApproved (root, id, approved) {
  if (!id || !FLOW_ID.test(id)) return
  const file = path.join(root, '.devflow', 'flows', id, 'state.json')
  let s
  try { s = JSON.parse(fs.readFileSync(file, 'utf8')) } catch { return }
  if (!s || typeof s !== 'object' || Array.isArray(s) || Boolean(s.approved) === approved) return
  s.approved = approved
  fs.writeFileSync(file, JSON.stringify(s, null, 2) + '\n')
}
