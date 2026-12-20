import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const PLUGIN_DIR = ''
const AGENT = 'opencode'
const SHELL_TOOLS = ['shell', 'bash']
const GUARD_DOWN = "devflow git guard: devflow's guard couldn't run, so this command is blocked because it mentions git. Give the user the exact command to run, and tell them to check the devflow install (devflow install --agent opencode)."

function locate (cwd, script) {
  for (let dir = path.resolve(cwd); ; dir = path.dirname(dir)) {
    const file = path.resolve(dir, PLUGIN_DIR, 'scripts', script)
    if (fs.existsSync(file) || path.dirname(dir) === dir) return file
  }
}

function run (cwd, script, args, payload) {
  const r = spawnSync('node', [locate(cwd, script), ...args, '--agent', AGENT], {
    cwd,
    input: JSON.stringify(payload),
    encoding: 'utf8',
    timeout: 20000,
    windowsHide: true
  })
  if (r.error || r.status !== 0) return { failed: true, reply: null }
  if (!r.stdout) return { failed: false, reply: null }
  try { return { failed: false, reply: JSON.parse(r.stdout) } } catch { return { failed: true, reply: null } }
}

function folder (ctx) {
  return ctx.location?.project?.directory || ctx.location?.directory || process.cwd()
}

function commandOf (event) {
  if (!SHELL_TOOLS.includes(event.tool)) return null
  const command = event.input?.command
  return typeof command === 'string' ? command : null
}

function contextOf (reply) {
  const text = reply?.hookSpecificOutput?.additionalContext
  return typeof text === 'string' ? text : ''
}

export default {
  id: 'devflow',
  async setup (ctx) {
    const cwd = folder(ctx)
    const starts = new Map()
    let lastSession
    const sessionOf = event => event.sessionID ?? lastSession

    await ctx.tool.hook('execute.before', event => {
      const command = commandOf(event)
      if (command === null) return
      const { failed, reply } = run(cwd, 'devflow-guard.mjs', [], { session_id: sessionOf(event), cwd, tool_name: 'Bash', tool_input: { command } })
      if (failed && /\bgit\b/i.test(command)) throw new Error(GUARD_DOWN)
      const out = reply?.hookSpecificOutput
      if (out?.permissionDecision === 'deny') throw new Error(out.permissionDecisionReason || 'devflow git guard: blocked')
    })

    // OpenCode has no session-start hook and rebuilds the system prompt on every call, so this adds devflow's
    // session-start text to each one: worked out once per session, or again while the session is on a flow.
    await ctx.session.hook('context', event => {
      lastSession = event.sessionID
      const session = source => contextOf(run(cwd, 'devflow.mjs', ['session'], { session_id: event.sessionID, cwd, hook_event_name: 'SessionStart', source }).reply)
      const onFlow = contextOf(run(cwd, 'devflow.mjs', ['active'], { session_id: event.sessionID, cwd, hook_event_name: 'UserPromptSubmit' }).reply)
      if (!onFlow && !starts.has(event.sessionID)) starts.set(event.sessionID, session('startup'))
      const text = onFlow ? session('compact') : starts.get(event.sessionID)
      if (text) event.system.push({ type: 'text', text })
    })
  }
}
