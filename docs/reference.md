# Reference

The details behind the [README](../README.md): settings, commands, hooks, saved work and upgrading. On Codex CLI, Cursor or OpenCode, read [Other coding agents](other-agents.md) too.

## Settings

Set these in `/plugin`, under devflow, Configure options. Saying otherwise in your request ("skip the adversarial review") wins for that run.

| Setting | Default | What it does |
|---|---|---|
| Git safety hook | on | While a flow is running in the conversation, blocks a force push, a push to the default branch (and any push before you approve), `reset --hard`, `clean -f`, `branch -D`, and commands that discard the whole working tree (`checkout .`, `restore .`, `checkout -f`, `switch --discard-changes`). The agent gives you the command to run instead. Conversations not on a flow aren't affected. |
| Stop before changes | on | The agent shows what it will change and waits for you to approve, in any words, before it edits a file or commits. The intent suggests replying `Build`. In Claude Code and Codex a hook holds this: until you have answered the intent and the agent has read your answer as approval and run `devflow approve`, edits outside `.devflow/` and prototypes are refused, and so are `git add`, `commit`, `push` and other git writes. Your approval covers the rest of the work, including pushing the branch and opening the pull request. Off, or on Cursor and OpenCode: only the written rule asks the agent to wait. |
| No code comments | on | The agent adds no comments or docstrings to code it writes or edits, unless you ask. It leaves existing comments alone unless a change makes them wrong. |
| devflow baseline | on | Loads the baseline into every session, so plain requests are worked by its rules and steps. Off: only flows carry devflow's rules. |
| Adversarial review | risky changes | When two fresh subagents try to break the change, keeping only findings a run proves: on risky changes (auth, permissions, payments, data migration or deletion, concurrency, public APIs), always, or never. |
| Subagents at once | 3 | How many tickets of a big job are built at the same time. 1 to 10. |
| Subagent model | auto | The model that builds a big job's tickets. `auto` uses the agent's fast model for tickets marked simple and its strong model for ones marked complex (Sonnet and Opus on Claude Code). Any model name is used for every ticket. |
| Issue tracker | auto | Where a big job's plan and tickets go. `auto` reads the git remote. Or `github`, `gitlab`, `files`. |

Outside `/plugin`, put the same settings in a JSON file:

- `~/.config/devflow/settings.json` for every project
- `.devflow/settings.json` at the project's git root for one project

The keys are `git_guard`, `stop_before_changes`, `no_comments` and `baseline` (`true` or `false`), `adversarial_review` (`risky changes`, `always` or `never`), `subagent_count` (a number), `subagent_model` (`auto` or a model name) and `tracker` (`auto`, `github`, `gitlab` or `files`). For example: `{"subagent_count": 5}`.

The project file overrides the user file, except that it can't turn the git guard off, so a cloned repo can't disarm it. In Claude Code, the `/plugin` options override both. devflow skips a missing or unreadable file and any value it doesn't know. To see the result, ask the agent to run `devflow settings`. It also shows the fast and strong model `auto` uses on your agent.

## Step commands

The skills behind the steps are commands too. Run any of them by itself, with or without a flow.

| Command | What it does |
|---|---|
| `/devflow:understand` | Explains how the code around a task or question works, where a change belongs and what could go wrong. |
| `/devflow:decide` | Settles open decisions and asks you once. Say "grill me" for a full interview. |
| `/devflow:prototype` | Answers one design question with throwaway code. |
| `/devflow:research` | Investigates a question in primary sources, in the background, and saves findings with citations. |
| `/devflow:shape` | Sketches types, signatures and module boundaries before any code. |
| `/devflow:plan` | Writes the plan, cuts a large job into tickets, and waits for your approval. |
| `/devflow:build` | Builds an approved plan test-first, directly or through subagents. |
| `/devflow:diagnose` | Finds the cause of a bug or slowdown, then fixes it with a regression test. |
| `/devflow:review` | Reviews a branch against the project's standards and against its plan. |
| `/devflow:check` | Finds what a change could break elsewhere, and proves the fact that makes it safe. |
| `/devflow:challenge` | Sends two fresh agents to break the change. Only findings backed by a run are kept. |
| `/devflow:prove` | Drives the running app as a user would and keeps the evidence. |
| `/devflow:ship` | Writes the pull request body with evidence, decisions and merge risk, then opens the pull request. |
| `/devflow:write` | Applies devflow's writing standard to plans, pull requests, commit messages and docs. |
| `/devflow:wizard` | Writes a script that walks you through steps only you can do, such as setting up secrets. |

## What runs in the background

devflow installs three hooks. All are small local scripts, listed in `plugin/hooks/hooks.json`. The first runs before shell commands and, in Claude Code and Codex, before file edits too.

| When | Script | What it does |
|---|---|---|
| Before each shell command and file edit | `devflow-guard.mjs` | Links the conversation to a flow when the command is a `devflow flow` command, and marks a shown intent when it is `devflow intent`. When it is `devflow approve`, approves the intent for the conversation and its flow, but only after you have answered it. Before that, refuses edits and git writes in the project. Then, only in a conversation on a flow, the git safety hook. |
| Session start, and after compaction | `devflow.mjs session` | Loads the devflow baseline and the no-comments rule, each if its setting is on. Then the flow the conversation is on, or one line when the project has unfinished flows. |
| Each message you send | `devflow.mjs active` | When the message answers a shown intent, tells the agent to run `devflow approve` if your answer approves it, in any words, or to show a revised intent if it doesn't. A message in an approved conversation closes the approval, so new work gets a new intent. Then reminds the agent which flow and step the conversation is on. |

## Changing devflow

Each thing you might want to change lives in one place:

| To change | Edit |
|---|---|
| The baseline rules | `plugin/baseline.md` |
| The no-comments rule | `plugin/no-comments.md` |
| The approval word | `APPROVAL` in `plugin/scripts/devflow-lib.mjs` |
| Which git commands the guard blocks | `BLOCKED` in `plugin/scripts/devflow-guard.mjs`. Codex's rules file and every agent's written instructions are built from it. |
| A setting's default | `DEFAULTS` in `plugin/scripts/devflow-lib.mjs`, and the same setting in `plugin/.claude-plugin/plugin.json` for `/plugin`. A test checks the two match. |
| A flow's steps | `plugin/skills/start/flows/<flow>.md` |
| A step | its skill in `plugin/skills/<step>/` |

## Picking up later

devflow saves every flow in the project under `.devflow/flows/` (git-ignored): its step, branch, plan and decision list, and a big job's tickets when they are kept as files.

- `/devflow:continue` in any session. With several unfinished flows it asks which, and `/devflow:continue <id>` skips the question.
- While a conversation is on a flow, devflow reminds the agent of it with every message, so a plain reply like "go with B" stays part of the flow.
- A flow that ships as a pull request is marked done when it merges (devflow checks with `gh`).
- When a session starts in a project with unfinished flows, devflow says so in one line.
- A big job resumes from its tickets. `devflow flow show <id>` names the ones that are ready.

## Where things are written

- **Plan and decisions**: `plan.md` and `decisions.md` in the flow's folder.
- **A big job's plan and tickets**: GitHub or GitLab issues when the git remote points there, with the plan as the parent issue. Otherwise files in the flow's folder.
- **Terms and lasting decisions**: `GLOSSARY.md` and `docs/adr/` in the repo, written when a term or a decision is settled.
- **The verification skill**: a `verify-*` skill in the project that says how to launch and drive the app. The plan offers to build one under Not doing, for a change with a screen. Without one, prove drives the change once and writes nothing to the repo.

## Coming from 1.2

- devflow no longer installs Matt Pocock's skills or pstack. In Claude Code, remove the two old plugins: `/plugin uninstall devflow-matt@devflow` and `/plugin uninstall devflow-pstack@devflow`. On other agents, `update` removes the skills the old install added.
- `/devflow:setup` and `/devflow:wrap` are gone. Nothing needs setting up, and `/devflow:learn` is the session review. `/devflow:start` and `/devflow:continue` stay.
- Small changes no longer run pstack's `poteto-mode`. The devflow baseline is always on instead, with or without a flow.
- The `small_changes`, `grilling` and `after_session` settings are gone and are ignored if still set.
- Flows saved by 1.2 still list, with their old step names.
- From 1.3.3 there are two flows, Feature and Bug. Saved Small and Big flows continue as Feature, at the same step.
- From 1.3.4 Feature has seven steps and Bug five. A flow saved with an older step number continues at the step with the same name or skill.
- From 1.3.5 the baseline setting is called `baseline`. A value saved as `mode` still applies.
- From 1.3.6 a plan lists what it leaves out under Not doing, and prove builds a verification skill only when you pull it in from there.
- From 1.3.7 every change stops once: the agent shows an intent (Outcome, Changes, Decisions, Verification) and waits for you to reply `go`. Plain requests stop too, and the Bug flow always stops after Diagnose. Your go covers pushing the branch and opening the pull request. A flow approved before 1.3.7 shows its intent again before it changes more files.
- From 1.3.8 devflow sees its intent and flow commands when the path uses Windows backslashes, so a go on Windows approves the intent.
- From 1.3.9 the intent ends with "Reply Build to build it.", but any reply that approves it works. The agent reads your answer and runs `devflow approve` to lift the stop; it can't do that before you answer.
