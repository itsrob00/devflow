#!/usr/bin/env node
// PreToolUse hook on shell commands and file edits. It does three things:
// - links the conversation to the flow a devflow flow command works on, and marks the gate when devflow intent runs
// - holds the stop: before the user approves an intent, file edits and git writes in the project are refused (stop_before_changes)
// - blocks the git commands in BLOCKED, so you run them yourself, but only in a conversation on an unfinished flow.
//   After the approval, a plain push of a branch that isn't the default one goes through.
// Flags are checked wherever they appear, and compound commands, `bash -c`, `$(...)` and here-docs piece by piece.
// Turn blocking off with the git_guard setting, or DEVFLOW_GUARD=off in the environment.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { agentFor, flowApproved, gateHeld, hookAgent, hookPayload, linkSession, linkedFlow, loadSettings, newFlowId, projectRoot, readGate, setFlowApproved, writeGate } from './devflow-lib.mjs'

const hookFrom = hookAgent(process.argv)
const host = agentFor(hookFrom)

function deny (reason) {
  refuse(`devflow git guard: ${reason}. Don't work around it; give the user the exact command to run.`)
}

const NOT_YET = "devflow: the user hasn't approved an intent yet, so nothing in the project changes. Show the intent, run devflow intent, end your turn and wait for their answer. Don't work around this."
const TOO_SOON = "devflow: the user hasn't answered an intent since you showed it, so there is nothing to approve. End your turn and wait for their answer. Don't work around this."

function refuse (text) {
  process.stdout.write(JSON.stringify(host.deny(text)))
  process.exit(0)
}

function allow () {
  if (host.allow) process.stdout.write(JSON.stringify(host.allow))
}

// ---------- shell parsing ----------

// Splits a command line into segments of words. Handles quotes, escapes, the separators
// ; & && || | and newlines, and pulls `$(...)` / backtick bodies out as extra commands.
export function parse (cmd) {
  const segments = []
  const nested = []
  let words = []
  let word = null
  let redirect = null
  const redirects = []
  let heredocs = []
  let pending = []
  const push = () => {
    if (word === null) return
    if (redirect === true) redirects.push(word)
    else if (redirect && redirect.heredoc) pending.push({ delim: word, strip: redirect.strip, to: heredocs })
    else if (!redirect) words.push(word)
    redirect = null
    word = null
  }
  const end = () => {
    push()
    if (words.length || redirects.length) segments.push({ words, redirects: [...redirects], heredocs })
    words = []
    redirects.length = 0
    heredocs = []
  }
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i]
    // a here-doc body starts on the next line; keep it as data, not commands
    if (c === '\n') push()
    if (c === '\n' && pending.length) {
      end()
      let at = i + 1
      for (const h of pending) {
        const body = []
        while (at < cmd.length) {
          const nl = cmd.indexOf('\n', at)
          const line = cmd.slice(at, nl < 0 ? cmd.length : nl)
          at = nl < 0 ? cmd.length : nl + 1
          if ((h.strip ? line.replace(/^\t+/, '') : line) === h.delim) break
          body.push(line)
        }
        h.to.push(body.join('\n'))
      }
      pending = []
      i = at - 1
      continue
    }
    if (c === '\\' && i + 1 < cmd.length) { word = (word ?? '') + cmd[++i]; continue }
    if (c === "'") {
      const j = cmd.indexOf("'", i + 1)
      word = (word ?? '') + cmd.slice(i + 1, j < 0 ? cmd.length : j)
      i = j < 0 ? cmd.length : j
      continue
    }
    if (c === '"') {
      let j = i + 1
      let s = ''
      while (j < cmd.length && cmd[j] !== '"') {
        // Inside double quotes a backslash escapes only $ ` " \ and a newline, so a Windows path keeps its backslashes.
        if (cmd[j] === '\\' && j + 1 < cmd.length && '$`"\\\n'.includes(cmd[j + 1])) { s += cmd[j + 1]; j += 2; continue }
        if (cmd[j] === '$' && cmd[j + 1] === '(') { const k = matchParen(cmd, j + 1); nested.push(cmd.slice(j + 2, k)); s += cmd.slice(j, k + 1); j = k + 1; continue }
        if (cmd[j] === '`') { const k = cmd.indexOf('`', j + 1); nested.push(cmd.slice(j + 1, k < 0 ? cmd.length : k)); j = k < 0 ? cmd.length : k + 1; continue }
        s += cmd[j++]
      }
      word = (word ?? '') + s
      i = j
      continue
    }
    if (c === '$' && cmd[i + 1] === '(') { const k = matchParen(cmd, i + 1); nested.push(cmd.slice(i + 2, k)); word = (word ?? '') + '$()'; i = k; continue }
    if (c === '`') { const k = cmd.indexOf('`', i + 1); nested.push(cmd.slice(i + 1, k < 0 ? cmd.length : k)); i = k < 0 ? cmd.length : k; continue }
    if (c === '(' || c === ')' || c === '{' && word === null || c === '}' && word === null) { end(); continue }
    if (c === ';' || c === '\n' || c === '&' || c === '|') {
      if (c === '&' && cmd[i + 1] === '>') { push(); redirect = true; i++; if (cmd[i + 1] === '>') i++; continue }
      end(); continue
    }
    if (c === '>' || c === '<') {
      if (word !== null && /^\d+$/.test(word)) word = null
      else push()
      if (c === '>') {
        if (cmd[i + 1] === '>' || cmd[i + 1] === '|') i++
        if (cmd[i + 1] === '&') { i++; while (/[\d-]/.test(cmd[i + 1] || '')) i++; continue }
        redirect = true
      } else {
        // input redirects and here-strings are reads; drop their operand. A here-doc keeps its delimiter.
        if (cmd[i + 1] === '<' && cmd[i + 2] !== '<') {
          i++
          const strip = cmd[i + 1] === '-'
          if (strip) i++
          redirect = { heredoc: true, strip }
          continue
        }
        if (cmd[i + 1] === '<') i += 2
        redirect = 'in'
      }
      continue
    }
    if (/\s/.test(c)) { push(); continue }
    word = (word ?? '') + c
  }
  end()
  return { segments: segments.map(s => ({ words: s.words, heredocs: s.heredocs })), nested }
}

function matchParen (s, open) {
  let depth = 0
  for (let i = open; i < s.length; i++) {
    if (s[i] === '(') depth++
    else if (s[i] === ')' && --depth === 0) return i
  }
  return s.length
}

// ---------- rules ----------

const GIT_GLOBAL_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path'])
const WHOLE_TREE = new Set(['.', './', ':/', ':', '*', ':/*'])

// Expands `-abc` into a, b, c.
function shortFlags (w) {
  if (!/^-[A-Za-z]/.test(w) || w.startsWith('--')) return []
  return [...w.slice(1)]
}

const has = (args, long, short) => args.some(a => a === long || a.startsWith(long + '=') || (short && shortFlags(a).includes(short)))

// The git commands the guard blocks: what to call it, the prefixes Codex's own rules file blocks, and the test the
// hook runs on the parsed subcommand, its options (before --) and its paths. Edit this list to change what's blocked.
export const BLOCKED = [
  { says: 'git push', prefixes: [['push']], when: (sub, opts, paths, ctx) => sub === 'push' && !ctx.pushOk?.(opts, paths) },
  { says: 'git reset --hard', prefixes: [['reset', '--hard']], when: (sub, opts) => sub === 'reset' && opts.includes('--hard') },
  {
    says: 'git clean -f',
    prefixes: [['clean', ['-f', '-fd', '-df', '-fx', '-xf', '-fdx', '-fxd', '-dfx', '-dxf', '-xfd', '-xdf', '--force']]],
    when: (sub, opts) => sub === 'clean' && has(opts, '--force', 'f')
  },
  {
    says: 'git branch -D',
    prefixes: [['branch', '-D']],
    when: (sub, opts) => sub === 'branch' && (opts.some(a => shortFlags(a).includes('D')) || (has(opts, '--delete', 'd') && has(opts, '--force', 'f')))
  },
  { says: 'git checkout .', tree: true, prefixes: [['checkout', '.']], when: (sub, opts, paths) => sub === 'checkout' && paths.some(p => WHOLE_TREE.has(p)) },
  { says: 'git checkout -f', tree: true, prefixes: [['checkout', '-f'], ['checkout', '--force']], when: (sub, opts) => sub === 'checkout' && has(opts, '--force', 'f') },
  {
    says: 'git restore .',
    tree: true,
    prefixes: [['restore', '.']],
    when: (sub, opts, paths) => sub === 'restore' && !(has(opts, '--staged', 'S') && !has(opts, '--worktree', 'W')) && paths.some(p => WHOLE_TREE.has(p))
  },
  {
    says: 'git switch --discard-changes',
    tree: true,
    prefixes: [['switch', '-f'], ['switch', '--discard-changes']],
    when: (sub, opts) => sub === 'switch' && (has(opts, '--force', 'f') || has(opts, '--discard-changes'))
  }
]

// Git commands that change the repo's history or index. Before the approval they are refused like a file edit.
const WRITES = new Set(['add', 'commit', 'merge', 'rebase', 'cherry-pick', 'revert', 'am', 'apply', 'stash', 'tag'])

export function gitWrites (command) {
  return check(command, 0, { writes: true }) !== null
}

function checkGit (args, ctx) {
  let i = 0
  while (i < args.length && args[i].startsWith('-')) {
    i += GIT_GLOBAL_WITH_VALUE.has(args[i]) ? 2 : 1
  }
  const sub = args[i]
  const rest = args.slice(i + 1)
  const opts = rest.slice(0, rest.indexOf('--') < 0 ? rest.length : rest.indexOf('--'))
  const paths = rest.filter(a => !a.startsWith('-'))
  if (ctx.writes) return WRITES.has(sub) || sub === 'push' ? `git ${sub}` : null
  const rule = BLOCKED.find(r => r.when(sub, opts, paths, ctx))
  return rule ? `${rule.says} is blocked` : null
}

function checkSegment ({ words, heredocs }, depth, ctx) {
  // drop leading env assignments and wrappers
  const w = words.slice()
  while (w.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(w[0])) w.shift()
  while (w.length && ['sudo', 'env', 'command', 'exec', 'nohup', 'time', 'timeout', 'xargs', 'nice'].includes(w[0])) {
    w.shift()
    while (w.length && (w[0].startsWith('-') || /^[A-Za-z_][A-Za-z0-9_]*=/.test(w[0]) || /^\d+[smhd]?$/.test(w[0]))) w.shift()
  }
  if (!w.length) return null
  const cmd = w[0].split(/[\\/]/).pop()
  const args = w.slice(1)
  if (['bash', 'sh', 'zsh', 'dash'].includes(cmd)) {
    const k = args.findIndex(a => a === '-c' || /^-[a-z]*c$/.test(a))
    if (k >= 0 && args[k + 1] !== undefined) return check(args[k + 1], depth + 1, ctx)
    // `bash <<EOF` runs its here-doc
    for (const h of heredocs) { const r = check(h, depth + 1, ctx); if (r) return r }
  }
  if (cmd === 'eval') return check(args.join(' '), depth + 1, ctx)
  if (cmd === 'git') return checkGit(args, ctx)
  return null
}

export function check (command, depth = 0, ctx = {}) {
  if (depth > 5) return 'command nests too deeply to check'
  const { segments, nested } = parse(command)
  for (const s of segments) {
    const r = checkSegment(s, depth, ctx)
    if (r) return r
  }
  for (const n of nested) {
    const r = check(n, depth + 1, ctx)
    if (r) return r
  }
  return null
}

// ---------- pushing after the approval ----------

const FORCE = ['--force', '--force-with-lease', '--force-if-includes', '--delete', '--mirror', '--all', '--prune', '--tags']

function git (cwd, ...args) {
  try { return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 3000 }).trim() } catch { return '' }
}

// A push is fine after the approval when it forces nothing, deletes nothing and lands on a branch that isn't the default.
// The default is what the remote's HEAD names, and main and master always count.
export function pushRule (cwd, { current = () => git(cwd, 'symbolic-ref', '--short', 'HEAD'), remoteHead = remote => git(cwd, 'symbolic-ref', '--short', `refs/remotes/${remote}/HEAD`) } = {}) {
  return (opts, paths) => {
    if (opts.some(a => FORCE.some(f => a === f || a.startsWith(f + '=')) || shortFlags(a).some(c => c === 'f' || c === 'd'))) return false
    const [remote = 'origin', ...specs] = paths
    const head = remoteHead(remote).split('/').slice(1).join('/')
    const protectedBranch = b => !b || b === 'HEAD' || b === 'main' || b === 'master' || b === head
    const here = current()
    const targets = specs.length ? specs : [here]
    return targets.every(spec => {
      if (spec.startsWith('+') || spec.startsWith(':')) return false
      const dst = (spec.includes(':') ? spec.split(':')[1] : spec).replace(/^refs\/heads\//, '')
      return !protectedBranch(dst === 'HEAD' ? here : dst)
    })
  }
}

// ---------- file edits before the approval ----------

const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit', 'apply_patch'])

// The files an edit tool call changes: its path field, or the files a patch names.
export function editedPaths (input) {
  const t = input?.tool_input
  if (!t || typeof t !== 'object') return []
  const named = [t.file_path, t.notebook_path, t.path].filter(p => typeof p === 'string')
  const patch = [t.command, t.patch, t.input].find(v => typeof v === 'string') || ''
  const inPatch = [...patch.matchAll(/^\*\*\* (?:Add|Update|Delete) File: (.+)$/gm)].map(m => m[1].trim())
  const moved = [...patch.matchAll(/^\*\*\* Move to: (.+)$/gm)].map(m => m[1].trim())
  return [...named, ...inPatch, ...moved]
}

// Before the approval an edit may touch devflow's own folder, a prototype (a name with "prototype" in it) and anything
// outside the project. Everything else waits.
export function editAllowed (root, cwd, file) {
  const abs = path.resolve(cwd || root, file)
  const rel = path.relative(root, abs)
  if (rel.startsWith('..') || path.isAbsolute(rel)) return true
  const parts = rel.split(path.sep)
  return parts[0] === '.devflow' || parts.some(p => /prototype/i.test(p))
}

// A word that runs devflow's CLI. Split on both slashes, so a Windows path matches on any platform.
const isDevflow = w => /^devflow(\.mjs)?$/.test(w.split(/[\\/]/).pop())

// The command runs devflow with this subcommand, such as devflow intent or devflow approve.
export function runsDevflow (command, sub) {
  return parse(command).segments.some(({ words }) => words.some((w, k) => isDevflow(w) && words[k + 1] === sub))
}

export const marksIntent = command => runsDevflow(command, 'intent')

// ---------- main ----------

export function inFlow (root, sessionId) {
  const id = linkedFlow(root, sessionId)
  if (!id) return false
  try {
    return JSON.parse(fs.readFileSync(path.join(root, '.devflow', 'flows', id, 'state.json'), 'utf8'))?.status !== 'done'
  } catch {
    return false
  }
}

// The flow a devflow flow new, set or show command works on. For new it's the id the command is about to create.
export function flowOf (root, command) {
  for (const { words } of parse(command).segments) {
    const i = words.findIndex((w, k) => isDevflow(w) && words[k + 1] === 'flow')
    if (i < 0) continue
    const [sub, id, ...rest] = words.slice(i + 2)
    if (sub === 'new' && rest.length) return newFlowId(root, rest.join(' '))
    if ((sub === 'set' || sub === 'show') && id && fs.existsSync(path.join(root, '.devflow', 'flows', id, 'state.json'))) return id
  }
  return null
}

function main () {
  let input
  try {
    input = hookPayload(JSON.parse(fs.readFileSync(0, 'utf8')), hookFrom)
  } catch {
    return allow()
  }
  const root = projectRoot(input)
  const settings = loadSettings(root)
  const held = gateHeld(hookFrom, settings)
  const session = input?.session_id
  const approved = () => readGate(root, session) === 'approved' || flowApproved(root, linkedFlow(root, session))
  const cwd = typeof input?.cwd === 'string' && input.cwd ? input.cwd : root

  if (EDIT_TOOLS.has(input?.tool_name)) {
    if (held && !approved()) {
      const files = editedPaths(input)
      if (!files.length || !files.every(f => editAllowed(root, cwd, f))) refuse(NOT_YET)
    }
    return allow()
  }

  const command = input?.tool_input?.command
  if (input?.tool_name !== 'Bash' || typeof command !== 'string') return allow()
  const id = flowOf(root, command)
  if (id) try { linkSession(root, session, id) } catch {}
  if (held && marksIntent(command)) {
    try {
      writeGate(root, session, 'intent')
      setFlowApproved(root, linkedFlow(root, session), false)
    } catch {}
  }
  if (held && runsDevflow(command, 'approve')) {
    if (readGate(root, session) !== 'replied') refuse(TOO_SOON)
    try {
      writeGate(root, session, 'approved')
      setFlowApproved(root, linkedFlow(root, session), true)
    } catch {}
  }
  const ok = held && approved()
  if (held && !ok && gitWrites(command)) refuse(NOT_YET)
  if (!settings.git_guard || !inFlow(root, session)) return allow()
  const r = check(command, 0, ok ? { pushOk: pushRule(cwd) } : {})
  if (r) deny(r)
  allow()
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
