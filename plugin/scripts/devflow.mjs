#!/usr/bin/env node
// devflow helper. Run from the project root.
//   devflow settings                   the settings in use
//   devflow flows                      unfinished flows, newest first; marks flows whose PR merged done
//   devflow flow new <flow> <title>    save a new flow; prints its id and folder
//   devflow flow set <id> key=value... update a saved flow: step, next, branch, tickets, pr, title, status, flow
//   devflow flow show <id>             everything a session needs to continue that flow, and nothing from the others
//   devflow flow done <id>             mark a flow finished
//   devflow intent                     after showing an intent: the user's answer lets the agent approve it
//   devflow approve                    after the user's answer approves the intent, in any words: lifts the stop
//   devflow session                    SessionStart hook: the baseline and no-comments rule, then the linked flow or the flows to continue
//   devflow active                     UserPromptSubmit hook: lets the agent approve once the user answers an intent, and reminds the agent of the linked flow
// The third hook, devflow-guard.mjs, links a conversation to the flow its devflow flow commands work on, marks the
// gate when devflow intent runs, and holds edits until devflow approve runs after the user's answer.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { ADAPTERS } from './devflow-adapters.mjs'
import { AGENTS, FLOW_ID, agentFor, currentAgent, gateHeld, hookAgent, hookPayload, linkedFlow, loadSettings, newFlowId, projectRoot, readGate, writeGate } from './devflow-lib.mjs'

// Hooks read their payload once here; the project folder comes from it, or from where the command runs.
const HOOKS = ['session', 'active']
const hookFrom = hookAgent(process.argv)
const installedAgent = currentAgent()
const input = HOOKS.includes(process.argv[2]) ? hookPayload(hookInput(), hookFrom) : null
const root = projectRoot(input)

function settings () {
  const s = loadSettings(root)
  const { fast, strong } = AGENTS[installedAgent].closest
  console.log(`git guard: ${s.git_guard ? 'on' : 'off'}`)
  console.log(`stop before changes: ${s.stop_before_changes ? (AGENTS[installedAgent].gate ? 'on' : `on, as a written rule only in ${AGENTS[installedAgent].label}`) : 'off'}`)
  console.log(`no code comments: ${s.no_comments ? 'on' : 'off'}`)
  console.log(`devflow baseline: ${s.baseline ? 'on' : 'off'}`)
  console.log(`adversarial review: ${s.adversarial_review}`)
  console.log(`subagents at once: ${s.subagent_count}`)
  console.log(`subagent model: ${s.subagent_model === 'auto' ? `auto (simple tickets: ${fast}, complex tickets: ${strong})` : s.subagent_model}`)
  console.log(`strong model: ${strong}`)
  console.log(`tracker: ${s.tracker === 'auto' ? 'auto (from the git remote)' : s.tracker}`)
}

// Each flow is saved in the project under .devflow/flows/<id>/: state.json (where it stands), plan.md, decisions.md
// and, for a big job tracked in files, tickets/. A session continuing one flow reads only that folder.
const FLOWS_DIR = path.join(root, '.devflow', 'flows')
const FIRST_STEP = { feature: '1. Understand', bug: '1. Diagnose' }
const MERGED_INTO_FEATURE = ['big', 'small']
const kindOf = name => MERGED_INTO_FEATURE.includes(name) ? 'feature' : name
const FIELDS = ['step', 'next', 'branch', 'tickets', 'pr', 'title', 'status', 'flow']

const rel = p => path.relative(root, p).split(path.sep).join('/')
const cap = s => s[0].toUpperCase() + s.slice(1)
const fail = msg => { console.error(msg); process.exit(2) }

// The folder name is the id, whatever state.json says, so a renamed or copied folder still reads and writes itself.
function readState (id) {
  if (!FLOW_ID.test(id)) return null
  const file = path.join(FLOWS_DIR, id, 'state.json')
  let s, mtime
  try { s = JSON.parse(fs.readFileSync(file, 'utf8')); mtime = fs.statSync(file).mtimeMs } catch (e) {
    return fs.existsSync(path.join(FLOWS_DIR, id)) ? { id, broken: `${rel(file)} ${e.code === 'ENOENT' ? 'is missing' : "isn't valid JSON"}` } : null
  }
  if (!s || typeof s !== 'object' || Array.isArray(s) || !FIRST_STEP[kindOf(s.flow)]) return { id, broken: `${rel(file)} doesn't name a flow (feature or bug)` }
  return {
    ...s,
    id,
    flow: kindOf(s.flow),
    title: s.title || id,
    step: s.step || FIRST_STEP[kindOf(s.flow)],
    status: s.status || 'active',
    updated: typeof s.updated === 'string' ? s.updated : new Date(mtime).toISOString()
  }
}

function writeState (state) {
  state.updated = new Date().toISOString()
  fs.writeFileSync(path.join(FLOWS_DIR, state.id, 'state.json'), JSON.stringify(state, null, 2) + '\n')
}

function savedFlows () {
  let ids = []
  try { ids = fs.readdirSync(FLOWS_DIR) } catch {}
  return ids.map(readState).filter(Boolean)
}

function needFlow (id) {
  if (!id) fail('usage: devflow flow set|show|done <id> ...')
  const state = readState(id)
  if (!state) fail(`no saved flow ${id}. Run devflow flows to see them.`)
  if (state.broken) fail(`flow ${id}: ${state.broken}. Fix or delete that file.`)
  return state
}

// A Status line saying the ticket is finished, and the Blocked by line naming the tickets it waits on.
const CLOSED = /^[ \t]*(?:[-*>#]+[ \t]*)?\**status:?\**:?[ \t]*`?(resolved|done|closed|complete|completed|wontfix|wont-fix|won't fix)`?[ \t]*\.?[ \t]*$/im
const BLOCKED_BY = /^[ \t]*(?:[-*>#]+[ \t]*)?\**blocked by:?\**:?(.*)$/im

const ticketNumber = file => Number(/^\d+/.exec(path.basename(file))?.[0] ?? NaN)

// Ticket files in number order. A ticket is ready when it is open and none of its blockers is.
function ticketFiles (dir) {
  let names
  try { names = fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isFile() && e.name.endsWith('.md')).map(e => e.name) } catch { return null }
  const all = names.sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).map(n => path.join(dir, n))
  const text = f => { try { return fs.readFileSync(f, 'utf8') } catch { return '' } }
  const open = all.filter(f => !CLOSED.test(text(f)))
  const waiting = new Set(open.map(ticketNumber))
  const blockers = f => (BLOCKED_BY.exec(text(f))?.[1].match(/\d+/g) || []).map(Number)
  return { all, open, ready: open.filter(f => !blockers(f).some(n => waiting.has(n))) }
}

// Tickets kept as files live in the flow's own tickets/ folder, unless its tickets ref names another folder.
function ticketDir (state) {
  const named = state.tickets && path.resolve(root, state.tickets)
  const isDir = d => { try { return fs.statSync(d).isDirectory() } catch { return false } }
  if (named && isDir(named)) return named
  const own = path.join(FLOWS_DIR, state.id, 'tickets')
  return isDir(own) ? own : null
}

function ticketLine (state) {
  const dir = ticketDir(state)
  const t = dir && ticketFiles(dir)
  if (!t || !t.all.length) return state.tickets ? `tickets: ${state.tickets} on the issue tracker; its open tickets with no open blocker are ready` : null
  if (!t.open.length) return `tickets: all ${t.all.length} in ${rel(dir)} are done`
  if (!t.ready.length) return `tickets: the ${t.open.length} open in ${rel(dir)} all wait on another open ticket`
  return `ready tickets: ${t.ready.map(f => path.basename(f)).join(', ')} in ${rel(dir)} (${t.open.length} of ${t.all.length} open)`
}

function flow ([sub, id, ...rest]) {
  if (sub === 'new') {
    const kind = kindOf((id || '').toLowerCase())
    if (!FIRST_STEP[kind] || !rest.length) fail(`usage: devflow flow new <${Object.keys(FIRST_STEP).join('|')}> <title>`)
    const title = rest.join(' ')
    const newId = newFlowId(root, title)
    fs.mkdirSync(path.join(FLOWS_DIR, newId), { recursive: true })
    const ignore = path.join(root, '.devflow', '.gitignore')
    if (!fs.existsSync(ignore)) fs.writeFileSync(ignore, '*\n')
    writeState({ id: newId, title, flow: kind, step: FIRST_STEP[kind], next: '', branch: '', tickets: '', status: 'active', created: new Date().toISOString() })
    console.log(`${newId}\t${rel(path.join(FLOWS_DIR, newId))}`)
  } else if (sub === 'set') {
    const state = needFlow(id)
    const usage = `usage: devflow flow set <id> ${FIELDS.map(f => f + '=...').join(' ')}`
    if (!rest.length) fail(usage)
    for (const kv of rest) {
      const i = kv.indexOf('=')
      const k = kv.slice(0, i)
      let v = kv.slice(i + 1)
      if (i < 1 || !FIELDS.includes(k)) fail(usage)
      if (k === 'flow' && !FIRST_STEP[v = kindOf(v.toLowerCase())]) fail(`flow must be one of ${Object.keys(FIRST_STEP).join(', ')}`)
      state[k] = v
    }
    writeState(state)
    console.log(`${state.id}: ${FIELDS.filter(f => state[f]).map(f => `${f}=${state[f]}`).join(', ')}`)
  } else if (sub === 'show') {
    const state = needFlow(id)
    const dir = path.join(FLOWS_DIR, state.id)
    console.log(`# Flow ${state.id}: ${state.title}`)
    console.log(`# This session works on this flow only: don't read other folders in ${rel(FLOWS_DIR)} or take steps from them, and save progress only on this id.`)
    console.log(`flow: ${cap(state.flow)}`)
    if (state.status !== 'active') console.log(`status: ${state.status}`)
    console.log(`step: ${state.step}`)
    if (state.next) console.log(`next: ${state.next}`)
    if (state.branch) console.log(`branch: ${state.branch}`)
    if (state.pr) console.log(`pr: ${state.pr}`)
    const t = ticketLine(state)
    if (t) console.log(t)
    console.log(`folder: ${rel(dir)}`)
    for (const [name, what] of [['plan.md', 'plan'], ['decisions.md', 'decisions']]) {
      if (fs.existsSync(path.join(dir, name))) console.log(`${what}: ${rel(path.join(dir, name))}`)
    }
  } else if (sub === 'done') {
    const state = needFlow(id)
    state.status = 'done'
    writeState(state)
    console.log(`${state.id}: done`)
  } else {
    fail('usage: devflow flow new|set|show|done ...')
  }
}

// A flow that ships as a PR is finished when the PR merges, so no later session has to close it. gh answers for the
// PR; without gh, a login or the network, the flow stays as it is. Open local tickets keep the flow going.
function prState (ref) {
  try {
    return execFileSync('gh', ['pr', 'view', ref, '--json', 'state', '--jq', '.state'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000 }).trim()
  } catch { return '' }
}

function closeMerged (flows) {
  const merged = []
  for (const f of flows) {
    if (f.status === 'done' || !f.pr) continue
    const dir = ticketDir(f)
    const t = dir && ticketFiles(dir)
    if (t && t.open.length) continue
    f.prState = prState(f.pr)
    if (f.prState !== 'MERGED') continue
    const { prState: _, ...state } = f
    writeState({ ...state, status: 'done' })
    f.status = 'done'
    merged.push(f)
  }
  return merged
}

function collect () {
  const saved = savedFlows()
  const ok = saved.filter(f => !f.broken)
  const merged = closeMerged(ok)
  return {
    active: ok.filter(f => f.status !== 'done').sort((a, b) => b.updated.localeCompare(a.updated)),
    merged,
    broken: saved.filter(f => f.broken)
  }
}

function flows () {
  const { active, merged, broken } = collect()
  for (const f of merged) console.log(`done: ${f.id} · ${f.title} (PR ${f.pr} merged)`)
  if (!active.length && !broken.length) { console.log('none'); return }
  active.forEach((f, i) => {
    const t = ticketLine(f)
    const pr = f.prState === 'OPEN' ? `waiting on PR ${f.pr} to merge` : f.prState === 'CLOSED' ? `PR ${f.pr} was closed without merging` : ''
    console.log(`${i + 1}. ${f.id} · ${cap(f.flow)} · step ${f.step} · ${f.updated.slice(0, 10)} · ${f.title}`)
    if (f.next || t || pr) console.log(`   ${[pr, f.next, t].filter(Boolean).join('; ')}`)
  })
  for (const f of broken) console.log(`unreadable: ${f.id}: ${f.broken}`)
}

function emit (event, additionalContext, systemMessage) {
  console.log(JSON.stringify(agentFor(hookFrom).context(event, additionalContext, systemMessage)))
}

const PLUGIN = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '')

// The agent a hook's message is worded for: the one the hook names, else the one devflow was installed for.
const wordedFor = ADAPTERS[hookFrom] ? hookFrom : installedAgent

// How a hook's message points at the start skill: by name on an agent devflow was installed for, else by its file
// in the plugin. That file is read directly, so the message also says what the plugin root is.
function startSkill () {
  if (ADAPTERS[wordedFor]) return `use the ${ADAPTERS[wordedFor].entrySkill.replace('{name}', 'start')} skill`
  return `read ${path.join(PLUGIN, 'skills', 'start', 'SKILL.md')} and follow it (in devflow's files, \${CLAUDE_PLUGIN_ROOT} means ${PLUGIN})`
}

// The line that tells the user, and the agent, that this project has work to continue.
function reminder () {
  let found
  try { found = collect() } catch { return null }
  const n = found.active.length
  if (!n) return null
  const titles = found.active.slice(0, 3).map(f => f.title)
  const more = n - titles.length
  const how = ADAPTERS[wordedFor] ? `${ADAPTERS[wordedFor].invoke.replace('{name}', 'continue')} in ${AGENTS[wordedFor].label}` : '/devflow:continue in Claude Code'
  const line = `devflow: ${n} unfinished flow${n === 1 ? '' : 's'} here (${titles.join(', ')}${more ? `, ${more} more` : ''}). Run devflow's continue skill to pick one up (${how}).`
  return { line, context: `${line} When the user asks to keep going without it, ${startSkill()} with that as the task; don't guess the flow or read flow folders yourself.` }
}

// The always-on rules, each a file in the plugin that its setting turns on. Edit the file to change the rule.
const RULES = [['baseline', 'baseline.md'], ['no_comments', 'no-comments.md']]

function rules () {
  const s = loadSettings(root)
  return RULES.filter(([key]) => s[key]).map(([key, file]) => {
    let text
    try { text = fs.readFileSync(path.join(PLUGIN, file), 'utf8').replace(/\r\n/g, '\n').trim() } catch { return '' }
    return key === 'baseline' && text && gateHeld(hookFrom, s) ? `${text}\n\n${intentCommand()}` : text
  }).filter(Boolean)
}

function intentCommand () {
  return `devflow's intent command is \`node "${path.join(PLUGIN, 'scripts', 'devflow.mjs').replace(/\\/g, '/')}" intent\`, run from the project root.`
}

// The flow this conversation is linked to, if it is still running.
function linked () {
  const state = readState(linkedFlow(root, input.session_id) || '')
  return state && !state.broken && state.status !== 'done' ? state : null
}

function activeLine (state) {
  return `devflow: on flow ${state.id} (${cap(state.flow)}: ${state.title}), step ${state.step}. ` +
    `Treat this message as part of it unless it's unrelated, and save progress with devflow flow set ${state.id}. ` +
    `If the start skill isn't in context, ${startSkill()}, then run devflow flow show ${state.id}.`
}

// SessionStart hook, also after compaction so the rules outlive the summary. A conversation already on a flow is
// reminded of it; a new one hears about the flows it could continue.
function session () {
  const out = rules()
  const state = linked()
  const r = state ? null : input.source === 'compact' ? null : reminder()
  if (state) out.push(activeLine(state))
  if (r) out.push(r.context)
  if (out.length) emit('SessionStart', out.join('\n\n'), r?.line)
}

function hookInput () {
  if (process.stdin.isTTY) return {}
  try { return JSON.parse(fs.readFileSync(0, 'utf8')) || {} } catch { return {} }
}

// The gate on each message: the user's answer to a shown intent lets the agent approve it with devflow approve, so any
// wording can approve. A message in an approved conversation closes the approval, so new work needs a new intent.
const REPLIED = "devflow: the user answered your intent. If the answer approves it, in any words, run devflow's intent command with approve in place of intent, then build it as the main agent through to its handoff. The approval covers commits, pushing the branch and opening the pull request; merging stays with the user. If the answer changes anything or leaves a question open, show a revised intent, run devflow intent, and wait."

function gate () {
  if (!gateHeld(hookFrom, loadSettings(root))) return null
  const was = readGate(root, input.session_id)
  if (was === 'intent' || was === 'replied') {
    writeGate(root, input.session_id, 'replied')
    return REPLIED
  }
  if (was) writeGate(root, input.session_id, null)
  return null
}

// UserPromptSubmit hook: a skill's instructions arrive once, so without this a plain follow-up message ("go with B")
// gets answered as ordinary chat and the flow is dropped.
function active () {
  const out = [gate()]
  const state = linked()
  if (state) out.push(activeLine(state))
  const text = out.filter(Boolean).join('\n\n')
  if (text) emit('UserPromptSubmit', text)
}

function intent () {
  console.log('Intent shown. End your turn and wait for the user to answer it.')
}

function approve () {
  console.log('Approved. Build the intent.')
}

const [cmd, ...args] = process.argv.slice(2)
if (cmd === 'settings') settings()
else if (cmd === 'flows') flows()
else if (cmd === 'flow') flow(args)
else if (cmd === 'session') session()
else if (cmd === 'active') active()
else if (cmd === 'intent') intent()
else if (cmd === 'approve') approve()
else {
  console.error('usage: devflow settings | flows | flow new|set|show|done ... | intent | approve')
  process.exit(2)
}
