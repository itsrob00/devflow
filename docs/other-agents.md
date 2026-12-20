# Other coding agents

devflow also runs on Codex CLI, Cursor and OpenCode. Installing it there doesn't change a [Claude Code install](../README.md#quick-start).

You need Node 18 or later and git. The installer runs through `npx`, which comes with Node.

**Install**, once per agent:

```
npx github:itsrob00/devflow install --agent <codex|cursor|opencode>
```

This puts devflow in your home folder. Add `--project` to put it in the current repo instead, under the git root, so a team can share one setup. The install:
- copies devflow's skills into the agent's skills folder, each named `devflow-<skill>` the way that agent expects
- writes the agent's hooks for the git guard, the devflow baseline and the flow reminders, plus the written fallbacks described below
- records every file it wrote in `~/.config/devflow/installs.json` (`.devflow/installs.json` with `--project`)

When it finishes, the install prints any step the agent still needs from you, such as trusting Codex's hooks.

**Update** re-runs every recorded install from the latest release. Name an agent to update only that one, and add `--project` to update only the installs in this repo:

```
npx github:itsrob00/devflow update [--agent <name>] [--project]
```

**Uninstall** removes exactly what the record lists:

```
npx github:itsrob00/devflow uninstall --agent <name> [--project]
```

Run the skills the way your agent runs skills, with the task after them or in your next message. The devflow baseline is loaded at session start here too.

| Agent | Start | Pick up later |
|---|---|---|
| Codex CLI | `$devflow-start <task>` | `$devflow-continue` |
| Cursor | `/devflow-start <task>` | `/devflow-continue` |
| OpenCode | `@devflow-start <task>` | `@devflow-continue` |

The step skills follow the same pattern, such as `$devflow-review`.

## Before the first run

- **Codex CLI** runs devflow's hooks only after you trust them. Run `/hooks` in Codex and trust each devflow hook. For a `--project` install, trust the project first. Codex skips a changed hook until you trust it again, so repeat this after each devflow update.
- **OpenCode** needs version 2 for devflow's plugin. If `opencode --version` shows 1.x, run `opencode upgrade --major`.
- **Cursor** needs nothing extra.

## Where the files go

Paths are for a user install, from your home folder. With `--project` they move into the repo, as noted. devflow's scripts go to `~/.config/devflow/runtime/<agent>/` (`.devflow/runtime/<agent>/` with `--project`).

| Agent | Skills | Always-on instructions | Hooks | Git guard backstop |
|---|---|---|---|---|
| Codex CLI | `.codex/skills` (project: `.agents/skills`) | `.codex/AGENTS.md` (project: `AGENTS.md`) | `.codex/hooks.json` | `.codex/rules/devflow.rules` |
| Cursor | `.cursor/skills` | rule `.cursor/rules/devflow.mdc`, always applied | `.cursor/hooks.json` | none |
| OpenCode | `.config/opencode/skills` (project: `.opencode/skills`) | `.config/opencode/AGENTS.md` (project: `AGENTS.md`) | plugin in `.config/opencode/devflow-plugin` (project: `.opencode/devflow-plugin`), added to the `plugins` list in `opencode.jsonc` | none |

- Codex's project skills go to `.agents/skills` because Codex reads no other project skills folder. Other agents read that folder too.
- With `--project`, the hook commands find `.devflow/runtime/<agent>` by walking up from the folder the agent runs in, so they work from any subfolder of the repo.
- When devflow edits a file you already have (a hooks file, `opencode.jsonc`, `AGENTS.md`), it adds its own entries, or a block between `devflow:begin` and `devflow:end` markers. Uninstall takes out only those.
- `opencode.jsonc` must be plain JSON with no comments. Otherwise install stops and tells you what to add by hand.

The settings work on every agent. There's no `/plugin` screen outside Claude Code, so use the settings files described under [Settings](reference.md#settings).

## What falls back to written instructions

Every install writes the git guard rules into the agent's always-on instructions, along with "check `devflow active` before replying", so devflow still behaves when hooks don't run. Beyond that:

- **The stop before changes.** Codex and Claude Code hold it with a hook that sees when you answer the intent. Cursor's prompt hook and OpenCode's plugin can't see your message, so there the stop is a written rule only.
- **Codex CLI.** Hooks run only in trusted projects. Until you trust a project, the written rules in `AGENTS.md` are all that guard it. If you keep an `AGENTS.override.md`, Codex reads it instead of `AGENTS.md` and never sees devflow's block, so copy the block across.
- **Cursor.** Cursor's prompt hook can't add context, so the per-message reminder comes from the always-applied rule. The guard hook fails closed: if it errors, Cursor blocks the command. Cursor doesn't promise to load a rule from your home folder, so if devflow's rule doesn't show up in Cursor's rules, install with `--project` in each repo.
- **OpenCode.** OpenCode has no session-start hook, so the plugin's per-prompt context hook carries what the session-start hook would: the devflow baseline, and the flow the conversation is on or the reminder of unfinished ones.

The Codex `.rules` file is a second guard that doesn't depend on hooks. It blocks the guarded git commands in every session, not only during a flow, because it can't tell whether a flow is running. When you need one of them, run it yourself in a terminal; to lift the block, uninstall devflow for Codex. Because it blocks `git push` too, on Codex your approval doesn't cover pushing: the agent gives you the push command. It only catches simple commands: Codex checks a `bash -c` script against the rules only when the script is a plain chain of commands, so a script with variables or `$(...)` gets past it. The hook guard still checks those.

Subagents run on your agent's own models. `devflow settings` shows the fast and strong model that `auto` picks there.
