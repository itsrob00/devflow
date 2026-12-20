// node --test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { isApproval } from '../plugin/scripts/devflow-lib.mjs'
import { check, editedPaths, flowOf, marksIntent, pushRule } from '../plugin/scripts/devflow-guard.mjs'
import { devflow as script, guard, readJson, sandbox, write } from './helpers.mjs'

function project () {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'devflow-gate-'))
  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: root })
  const env = { ...process.env, CLAUDE_PROJECT_DIR: root, HOME: root, USERPROFILE: root, CLAUDE_CONFIG_DIR: root, CLAUDE_PLUGIN_OPTION_NO_COMMENTS: 'false', CLAUDE_PLUGIN_OPTION_BASELINE: 'false' }
  for (const k of ['DEVFLOW_STOP', 'DEVFLOW_GUARD', 'DEVFLOW_AGENT']) delete env[k]
  const hook = (file, args, input) => execFileSync('node', [file, ...args], { cwd: root, encoding: 'utf8', env, input: JSON.stringify({ cwd: root, ...input }) })
  const verdict = out => out ? (JSON.parse(out).hookSpecificOutput?.permissionDecision ?? JSON.parse(out).permission ?? 'allow') : 'allow'
  return {
    root,
    env,
    edit: (session, file, args = []) => verdict(hook(guard, args, { session_id: session, tool_name: 'Edit', tool_input: { file_path: path.join(root, file), old_string: 'a', new_string: 'b' } })),
    bash: (session, command, args = []) => verdict(hook(guard, args, { session_id: session, tool_name: 'Bash', tool_input: { command } })),
    say: (session, prompt, args = []) => {
      const out = hook(script, ['active', ...args], { session_id: session, hook_event_name: 'UserPromptSubmit', prompt })
      return out ? JSON.parse(out).hookSpecificOutput.additionalContext : ''
    },
    shown: (session, args = []) => hook(guard, args, { session_id: session, tool_name: 'Bash', tool_input: { command: 'node "/plugins/devflow/scripts/devflow.mjs" intent' } })
  }
}

test('the approval is the word go on its own, in any case and with ordinary punctuation', () => {
  for (const yes of ['go', 'Go', 'GO!', ' go. ', '"go"', '**go**']) assert.ok(isApproval(yes), yes)
  for (const no of ['go with B', 'yes', "don't go", 'go?no', '', null, 'go ahead and change X']) assert.ok(!isApproval(no), String(no))
})

test('before the go, edits and git writes in the project are refused; after an intent and go they go through', () => {
  const p = project()
  assert.equal(p.edit('s1', 'src/app.js'), 'deny')
  assert.equal(p.bash('s1', 'git add -A && git commit -m wip'), 'deny')
  assert.equal(p.bash('s1', 'git status && git log -3 && node --test'), 'allow')

  assert.equal(p.say('s1', 'go'), 'devflow: the user said go, but no intent is waiting for it. Show the intent again, run devflow intent, and wait.')
  assert.equal(p.edit('s1', 'src/app.js'), 'deny')

  p.shown('s1')
  assert.equal(p.edit('s1', 'src/app.js'), 'deny', 'showing an intent approves nothing by itself')
  assert.match(p.say('s1', 'Go!'), /^devflow: the user said go\. Build the intent you showed/)
  assert.equal(p.edit('s1', 'src/app.js'), 'allow')
  assert.equal(p.bash('s1', 'git add -A && git commit -m done'), 'allow')
  assert.equal(p.edit('s2', 'src/app.js'), 'deny', 'another conversation is not approved')

  assert.equal(p.say('s1', 'now also rename the button'), '')
  assert.equal(p.edit('s1', 'src/app.js'), 'deny', 'a new request needs a new intent')
})

test('a reply other than go to a shown intent closes it, so a correction needs a revised intent', () => {
  const p = project()
  p.shown('s1')
  assert.equal(p.say('s1', 'use a dropdown instead'), '')
  assert.match(p.say('s1', 'go'), /no intent is waiting/)
  assert.equal(p.edit('s1', 'src/app.js'), 'deny')
})

test("before the go, devflow's own folder, prototypes and files outside the project can still be written", () => {
  const p = project()
  assert.equal(p.edit('s1', '.devflow/flows/cart/plan.md'), 'allow')
  assert.equal(p.edit('s1', 'src/cart.prototype.tsx'), 'allow')
  assert.equal(p.edit('s1', 'prototypes/checkout/index.html'), 'allow')
  assert.equal(p.edit('s1', path.join('..', 'scratch.txt')), 'allow')
  assert.equal(p.edit('s1', 'src/cart.tsx'), 'deny')
})

test('a flow approved at its stop stays approved in a later conversation, until a new intent is shown for it', () => {
  const p = project()
  execFileSync('node', [script, 'flow', 'new', 'feature', 'Cart'], { cwd: p.root, env: p.env })
  p.bash('s1', 'node "/plugins/devflow/scripts/devflow.mjs" flow new feature Cart')
  write(path.join(p.root, '.devflow', 'sessions', 's1'), 'cart\n')
  p.shown('s1')
  p.say('s1', 'go')
  assert.equal(readJson(path.join(p.root, '.devflow', 'flows', 'cart', 'state.json')).approved, true)

  p.bash('s2', 'node "/plugins/devflow/scripts/devflow.mjs" flow show cart')
  assert.equal(p.edit('s2', 'src/cart.tsx'), 'allow')
  p.say('s2', 'how is it going?')
  assert.equal(p.edit('s2', 'src/cart.tsx'), 'allow', 'a question mid-flow keeps the flow approved')

  p.shown('s2')
  assert.equal(readJson(path.join(p.root, '.devflow', 'flows', 'cart', 'state.json')).approved, false)
  assert.equal(p.edit('s2', 'src/cart.tsx'), 'deny')
})

test('the agent cannot approve its own flow with devflow flow set', () => {
  const p = project()
  execFileSync('node', [script, 'flow', 'new', 'feature', 'Cart'], { cwd: p.root, env: p.env })
  assert.throws(() => execFileSync('node', [script, 'flow', 'set', 'cart', 'approved=true'], { cwd: p.root, env: p.env, stdio: 'pipe' }))
})

test('after the go, a plain push of the flow branch goes through; a force push or a push to the default branch stays blocked', () => {
  const p = project()
  execFileSync('git', ['checkout', '-q', '-b', 'cart-total'], { cwd: p.root })
  execFileSync('node', [script, 'flow', 'new', 'feature', 'Cart'], { cwd: p.root, env: p.env })
  write(path.join(p.root, '.devflow', 'sessions', 's1'), 'cart\n')
  assert.equal(p.bash('s1', 'git push -u origin cart-total'), 'deny')
  p.shown('s1')
  p.say('s1', 'go')
  assert.equal(p.bash('s1', 'git push -u origin cart-total'), 'allow')
  assert.equal(p.bash('s1', 'git push'), 'allow')
  for (const c of ['git push --force', 'git push -f origin cart-total', 'git push origin +cart-total', 'git push origin main', 'git push origin HEAD:main', 'git push --delete origin cart-total', 'git push origin :cart-total', 'git reset --hard']) {
    assert.equal(p.bash('s1', c), 'deny', c)
  }
  execFileSync('git', ['symbolic-ref', 'HEAD', 'refs/heads/main'], { cwd: p.root })
  assert.equal(p.bash('s1', 'git push'), 'deny', 'pushing while on main')
})

test('the push rule counts the branch the remote names as default, and main and master always', () => {
  const ok = pushRule('.', { current: () => 'feat', remoteHead: () => 'origin/trunk' })
  const at = cmd => check(cmd, 0, { pushOk: ok })
  assert.equal(at('git push origin feat'), null)
  assert.equal(at('git push origin feat:feat'), null)
  assert.match(at('git push origin trunk'), /blocked/)
  assert.match(at('git push origin feat:master'), /blocked/)
  assert.match(at('git push --force-with-lease'), /blocked/)
  assert.match(check('git push origin feat'), /blocked/, 'with no go there is no push rule')
})

test('an edit tool call names its files by path or in a patch', () => {
  assert.deepEqual(editedPaths({ tool_input: { file_path: '/p/a.js' } }), ['/p/a.js'])
  assert.deepEqual(editedPaths({ tool_input: { notebook_path: 'n.ipynb' } }), ['n.ipynb'])
  const patch = '*** Begin Patch\n*** Update File: src/a.js\n@@\n-a\n+b\n*** Add File: .devflow/flows/x/plan.md\n+hi\n*** End Patch'
  assert.deepEqual(editedPaths({ tool_input: { command: patch } }), ['src/a.js', '.devflow/flows/x/plan.md'])
})

test('the stop is held only where hooks see the user message, and the setting turns it off', () => {
  const p = project()
  assert.equal(p.edit('s1', 'src/app.js', ['--agent', 'codex']), 'deny')
  assert.equal(p.bash('s1', 'git commit -m x', ['--agent', 'cursor']), 'allow')
  assert.equal(p.say('s1', 'go', ['--agent', 'cursor']), '')
  write(path.join(p.root, '.devflow', 'settings.json'), JSON.stringify({ stop_before_changes: false }))
  assert.equal(p.edit('s1', 'src/app.js'), 'allow')
  assert.equal(p.bash('s1', 'git commit -m x'), 'allow')
})

test('the edit hook is installed for Codex on its patch tool, and not for Cursor', () => {
  const s = sandbox({ name: 'devflow-gate-install' })
  assert.equal(s.run('install', '--agent', 'codex').status, 0)
  const codex = readJson(path.join(s.home, '.codex', 'hooks.json')).hooks.PreToolUse
  assert.deepEqual(codex.map(g => g.matcher), ['Bash', 'apply_patch|Edit|Write'])
  assert.equal(s.run('install', '--agent', 'cursor').status, 0)
  const cursor = readJson(path.join(s.home, '.cursor', 'hooks.json')).hooks.preToolUse
  assert.deepEqual(cursor.map(h => h.matcher), ['Shell'])
})

test('devflow intent and devflow flow are seen when the path uses Windows backslashes', () => {
  for (const cmd of [
    'node "C:\\Users\\Rob\\.claude\\plugins\\devflow\\scripts\\devflow.mjs" intent',
    "node 'C:\\Users\\Rob\\devflow\\scripts\\devflow.mjs' intent",
    'node "C:/Users/Rob/devflow/scripts/devflow.mjs" intent',
    'node "/home/rob/devflow/scripts/devflow.mjs" intent'
  ]) assert.ok(marksIntent(cmd), cmd)
  assert.ok(!marksIntent('node "C:\\Users\\Rob\\scripts\\devflow.mjs" flows'))
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'devflow-win-'))
  assert.equal(flowOf(root, 'node "C:\\Users\\Rob\\scripts\\devflow.mjs" flow new feature "Fix login"'), 'fix-login')
})
