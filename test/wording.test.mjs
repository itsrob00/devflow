import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const skills = fileURLToPath(new URL('../plugin/skills/', import.meta.url))

function texts () {
  const out = {}
  const walk = dir => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, e.name)
      if (e.isDirectory()) walk(file)
      else if (e.name.endsWith('.md')) out[path.relative(skills, file).split(path.sep).join('/')] = fs.readFileSync(file, 'utf8')
    }
  }
  walk(skills)
  return out
}

const HOST_ONLY = /AskUserQuestion|TodoWrite|Skill tool|\/clear|\/plugin|\/devflow:/

test('devflow skill texts name a host-only tool or command only beside the Claude Code way to do the step', () => {
  const all = texts()
  assert.ok(Object.keys(all).length >= 7)
  for (const [name, text] of Object.entries(all)) {
    text.split('\n').forEach((line, i) => {
      if (!HOST_ONLY.test(line)) return
      assert.match(line, /Claude Code/, `${name}:${i + 1} names a host-only tool or command: ${line.trim()}`)
    })
  }
})

test("each entry point keeps $ARGUMENTS as a hint and takes the task from the user's message when it is empty or unfilled", () => {
  const all = texts()
  for (const entry of ['start', 'continue']) {
    assert.match(all[`${entry}/SKILL.md`], /\$ARGUMENTS/, entry)
    assert.match(all[`${entry}/SKILL.md`], /user's message/, entry)
  }
})

test('the README image shows the steps each flow has, in order', () => {
  const all = texts()
  const svg = fs.readFileSync(new URL('../docs/flows.svg', import.meta.url), 'utf8')
  const baseline = fs.readFileSync(new URL('../plugin/baseline.md', import.meta.url), 'utf8').split('## A request with no flow')[1]
  for (const [flow, text] of [['baseline', baseline], ['feature', all['start/flows/feature.md']], ['bug', all['start/flows/bug.md']]]) {
    const steps = [...text.matchAll(/^(\d+\. )\*\*(\w+)/gm)].map(m => m[1] + m[2])
    const group = svg.split(`<g id="flow-${flow}">`)[1].split('</g>')[0]
    const shown = [...group.matchAll(/class="name step">([^<]+)</g)].map(m => m[1])
    assert.ok(steps.length >= 3, flow)
    assert.deepEqual(shown, steps, flow)
  }
})

test('no skill starts by itself: every one waits for its command', () => {
  for (const [name, text] of Object.entries(texts())) {
    if (name.endsWith('/SKILL.md')) assert.match(text, /^disable-model-invocation: true$/m, name)
  }
})

test('every skill a flow names exists, and only the entry points and flow files name another skill by its file', () => {
  const all = texts()
  const skills = new Set(Object.keys(all).filter(n => n.endsWith('/SKILL.md')).map(n => n.split('/')[0]))
  for (const flow of ['feature', 'bug']) {
    const text = all[`start/flows/${flow}.md`]
    assert.ok(text, flow)
    for (const [, name] of text.matchAll(/`([a-z]+)`/g)) assert.ok(skills.has(name), `${flow}.md names ${name}`)
  }
  for (const [name, text] of Object.entries(all)) {
    if (name.startsWith('start/') || name.startsWith('continue/')) continue
    assert.doesNotMatch(text, /CLAUDE_PLUGIN_ROOT|skills\/[a-z]+\/SKILL\.md/, name)
  }
})

test('every flow has its plan, commit messages and pull request body written to the write standard', () => {
  const all = texts()
  for (const flow of ['feature', 'bug']) assert.match(all[`start/flows/${flow}.md`], /commit messages and the pull request body, follows `write`/, flow)
})

test('every flow stops once to show the intent, and a small change needs no flow but keeps the stop', () => {
  const all = texts()
  const baseline = fs.readFileSync(new URL('../plugin/baseline.md', import.meta.url), 'utf8')
  for (const heading of ['## Outcome', '## Changes', '## Decisions', '## Verification']) assert.match(baseline, new RegExp(heading), heading)
  assert.match(baseline, /Reply Build to build it\./)
  assert.match(all['start/flows/feature.md'], /Show it as the intent and stop/)
  assert.match(all['start/flows/bug.md'], /Then stop: show the cause and the fix as the intent/)
  assert.match(all['start/SKILL.md'], /A small change needs no flow.*with the same stop/)
  assert.match(all['plan/SKILL.md'], /Reply Build to build it\./)
  assert.match(all['start/flows/feature.md'], /No pull request per ticket/)
})
