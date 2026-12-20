---
name: start
description: Run development work as a devflow flow. Picks the flow (feature or bug), runs each step's skill, stops once to show the plan, then builds, proves and ships. With nothing, picks up unfinished work.
argument-hint: "[what you want done, or nothing to keep going]"
disable-model-invocation: true
---

Task (a hint the host fills in): $ARGUMENTS

If that line is empty or shows no text, the task is in the user's message.

`devflow` means `node "${CLAUDE_PLUGIN_ROOT}/scripts/devflow.mjs"`, run from the project root. If devflow baseline's seven rules aren't in context, read `${CLAUDE_PLUGIN_ROOT}/baseline.md`. They apply to every step. Inside a flow, the flow's steps replace the baseline's six.

## 1. Keep going, or start

**Nothing, "keep going", or a saved flow's id or title:** run `devflow flows`. Take the one unfinished flow, or the one named. With several and none named, ask which. With none, say so and stop. Run `devflow flow show <id>` and continue the flow's file at the saved step. A flow saved before 1.3.4 names its step by an old number: continue at the step whose name or skill matches. Don't redo finished steps or re-explore the code: the plan, decision list and tickets are the context.

**Anything else** is new work.

## 2. Pick the flow

- **Feature:** new or changed behaviour, from one session's work to a migration. The plan decides whether it needs tickets.
- **Bug:** something is broken, throws, fails or got slower.

**A small change needs no flow.** When it is clear what to do, in one or two files, with nothing for the user to decide, say so in one line and work it by the baseline's six steps. If it grows, start a Feature.

Name the flow and why in one line. Ask only when both fit equally. Then:

- `devflow flow new <flow> <short title>` prints the flow's id and folder, where the plan, decision list and tickets live.
- `devflow settings`, once. What the user says in this conversation overrides a setting.
- Not a git repository: `git init`, and say so.

## 3. Run the flow

Read `${CLAUDE_PLUGIN_ROOT}/skills/start/flows/<flow>.md` and work its steps in order.

- **The skill `x`** is `${CLAUDE_PLUGIN_ROOT}/skills/x/SKILL.md`. Read it at its step, once per conversation, and follow it to its "Done when" line. A step that looks obvious still runs its skill. A skipped one is reported with the reason.
- **One stop.** Only the plan waits for the user's go. Nothing else waits except a decision that is theirs or an action that cannot be undone.
- **Save as you go.** After each step, `devflow flow set <id> step="<n>. <name>"` with the step to continue from. Add `next="..."` when a later session needs one more line, and `branch=`, `tickets=` and `pr=` as the flow gets them.
- **Keep a visible list** of the steps (Claude Code's `TodoWrite`, or a checklist in the conversation) and tick each as it finishes.
- **Stay quiet between steps.** One line per finished step: what it settled or found. Full detail goes in the plan, the decision list and the final report, not the conversation.

One flow at a time. Unrelated work mid-flow: say the flow is saved, then start the new one. A flow that outgrows its kind: `devflow flow set <id> flow=<kind>`, said in one line.

## Git

With the git guard on, `git push`, `reset --hard`, `clean -f`, `branch -D` and commands that discard the working tree are blocked while a flow runs. Run a blocked command on its own, never chained after a commit. When a step needs one, give the user the exact command and carry on with what doesn't depend on it. Never look for another way to do the same thing.

## Finish

A flow with a pull request is finished when it merges: `devflow flows` marks it done. Without one: `devflow flow done <id>`. If the session ends with work left, tell the user devflow's continue skill picks it up (`/devflow:continue` in Claude Code).

Report in a few lines: what changed, the evidence, the decisions you took for the user, any skipped step and why, and what is left for them. If the user corrected the same kind of mistake twice, suggest devflow's learn skill in one line (`/devflow:learn` in Claude Code). Don't run it unasked.
