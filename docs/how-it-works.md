# How devflow works

Every step of the baseline and the two flows, behind the short version in the [README](../README.md).

## The baseline

The baseline is about 400 words of working rules, loaded into every session. With it, the agent handles a plain request in six steps: say the goal, read the code, ask at most once, build, prove it, and report with evidence. It commits or pushes only when you ask.

The same seven rules sit behind every step of both flows:

1. **Decide and proceed.** Look facts up instead of asking. Ask only about direction, preference, or what cannot be undone.
2. **Make the smallest change that solves it.** Remove before adding.
3. **Prove it on the real thing.** "It compiles" is not proof.
4. **Fix causes, not symptoms.** Reproduce the problem first.
5. **Work in small units,** and check each one before starting the next.
6. **Keep the main context small.** Hand bulk reading and independent work to subagents, which are separate agents with a fresh memory.
7. **Fix repeated mistakes with structure.** Prefer a better design, a type or a test over another written instruction.

The full text is in [plugin/baseline.md](../plugin/baseline.md).

## The Feature flow

| Step | What happens |
|---|---|
| 1. Understand | Reads the code the task touches, how it works and what could go wrong. |
| 2. Decide | Settles the open questions. It takes the ones it can answer with confidence and asks you the rest in one round, five at most, each with a recommended answer. |
| 3. Plan | Sketches the types and module boundaries first when the change adds any, then writes what will be built and how it will be proven. **This is the one stop: nothing is built until you say go.** |
| 4. Build | Works test-first on its own branch: a failing test for the next behaviour, then the code that passes it. |
| 5. Review | A reviewer with fresh context reads the result against the project's coding standards and, separately, against the plan. Then it looks for what the change could break elsewhere. On risky changes, such as payments or permissions, two more agents try to break it, and only failures they can reproduce count. |
| 6. Prove | Drives the running app the way a user would and keeps the evidence. A change with nothing to run, such as a refactor or a library internal, skips it in one line. |
| 7. Ship | Prepares one pull request with the evidence, the decisions taken for you and the merge risk. |

**Large jobs use the same seven steps.** When the plan finds more work than one session can hold, such as a migration or a new project, it cuts the work into tickets that record which others they depend on. Independent tickets are built in parallel, each by its own subagent in an isolated copy of the code (a git worktree). The main session reads every diff and runs the full test suite before merging each one. You still get one plan to approve and one pull request to review.

## The Bug flow

| Step | What happens |
|---|---|
| 1. Diagnose | Builds a command that fails because of the bug, reduces it to the smallest case, and proves the cause with a run. Waits for your go only when the fix is more than a small change. |
| 2. Fix | Writes a regression test that fails, then fixes the cause so it passes. |
| 3. Check | Looks for what the fix could break elsewhere. |
| 4. Prove | For a bug a user can see, replays the original problem in the running app and shows it is gone. |
| 5. Ship | Commits with a message that names the cause, and prepares a pull request when you want one. |
