---
name: challenge
description: Adversarial review. Fresh subagents try to break a change or a design, and only findings proven by a run survive. For risky changes such as auth, payments, data migrations or deletion, concurrency and public APIs.
argument-hint: "[branch, diff or design]"
disable-model-invocation: true
---

# Challenge

Adversaries try to break the work. A finding counts only when a run proves it.

1. **Frame.** The scope is what the user names, or the branch's diff from the default branch with uncommitted changes. State the intent in two or three lines, from the plan, commits and request. If it is unclear, ask.
2. **Send two adversaries at once,** fresh subagents on the strong model, each in its own worktree with the scope, the intent and this brief:

   > Break this change. Prove each finding with a run against the real code: a failing test, a repro script, or output showing the wrong behaviour. For a design, run a prototype or probe the current code. Report each with a title, the exact command, its output, and the output the intent requires. Leave out anything you didn't run, including style, naming, structure and risks that need a future change. No findings is a valid result.

3. **Verify.** Rerun each finding's command yourself. Keep it when the output shows a failure that breaks the intent. Merge findings with one cause. Remove the worktrees.
4. **Report** the intent, each kept finding with its command, output and how it breaks the intent (or "no verified findings"), and how many each adversary had dropped and why.

Inside a flow, fix each verified finding and rerun its command to show it passes. Outside one, report only.

**Done when** every reported finding has a command you reran yourself, and the worktrees are gone.
