# devflow

**A development workflow for coding agents. It plans the work, waits for your go, then builds it, tests it and proves it works before you merge.**

Coding agents such as Claude Code write code fast. The slow part is knowing whether to trust it: did the agent understand the problem, did it break something else, did it run the thing at all? devflow gives the agent an engineering process to follow, and makes it show evidence at the end.

![devflow in three terminal windows. The baseline, the Feature flow and the Bug flow, each listing its steps and marking with an arrow the ones that may need you. The same steps are written out in docs/how-it-works.md.](docs/flows.svg)

## Quick start

You need [Claude Code](https://code.claude.com/docs), [Node](https://nodejs.org) 18 or later, and git. For Codex CLI, Cursor or OpenCode, follow [this guide](docs/other-agents.md) instead.

1. Install the plugin from inside Claude Code, then restart it:

   ```
   /plugin marketplace add itsrob00/devflow
   /plugin install devflow@devflow
   ```

2. Describe a task in your own words:

   ```
   /devflow:start <what you want done>
   ```

3. For a feature, answer its questions and approve the plan. Small bug fixes go ahead without a stop.

Progress is saved after every step. To pick up where you left off in a new session, type `/devflow:continue`.

## How it works

- **The baseline** is always on. Ask for a small change and the agent follows six careful steps, with no command to type.
- **The Feature flow** is for new or changed behaviour, of any size. It plans first and builds nothing until you say go. A large job is cut into tickets, and independent ones are built in parallel.
- **The Bug flow** is for anything broken or slow. It reproduces the problem and proves the cause before fixing it, then adds a regression test so it stays fixed.

Both flows start with `/devflow:start`, and devflow picks the right one from your description. [How devflow works](docs/how-it-works.md) explains every step.

## Why you can trust the result

![The trust pyramid, from the base up: design, automated checks, verification, written rules. Each layer names the devflow steps that use it. The lower the layer, the harder it is to skip.](docs/trust-pyramid.svg)

An agent can ignore a written rule, but not a failing test. So devflow settles the design first, locks behaviour in with tests, then verifies the result with independent reviewers and real runs.

devflow itself is mostly written instructions, so an agent can still skip a step. That is why the pull request shows evidence you can check yourself.

## Good to know

- **You stay in control.** The pull request lists every decision the agent made for you. While a flow runs, a git safety hook blocks `git push` and commands that destroy work, so you do the pushing.
- **Flows use more of your plan's usage** than a plain request, and a large job can take hours. For small changes, just ask.
- **Mistakes can become checks.** When the agent keeps getting something wrong, `/devflow:learn` turns the fix into a design change, a type or a test.

## Learn more

- [How devflow works](docs/how-it-works.md): the rules and every step.
- [Reference](docs/reference.md): settings, all commands, hooks and upgrading.
- [Contributing](CONTRIBUTING.md) and [design decisions](docs/adr/).

## Credits

Adapted from [Matt Pocock's skills](https://github.com/mattpocock/skills) and Lauren Tan's pstack ([original](https://github.com/cursor/plugins), [mirror](https://github.com/backnotprop/pstack)), both MIT. See [plugin/CREDITS.md](plugin/CREDITS.md). devflow is [MIT](LICENSE) too.
