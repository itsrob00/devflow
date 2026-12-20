---
name: plan
description: Write what will be built and how it will be proven, cut a big job into tickets, then show the plan and wait once for the user's go. Runs after the open decisions are settled.
argument-hint: "[the work to plan]"
disable-model-invocation: true
---

# Plan

A plan the user can approve in one read, from the task, the code and the decisions already made. Don't interview. Write it to `plan.md` in the flow's folder:

1. **Done means.** One or two checks you can run or observe that show the work is finished. For a migration or a sweep, capture the starting state now.
2. **What changes.** First in the user's terms: what someone can do or see afterwards. Then the modules, interfaces and design sketch, in the glossary's terms. No file paths or code, except a prototype snippet that states a decision better than prose. Then acceptance criteria, each a checkable behaviour.
3. **Test seams.** The public interface each test goes through. Prefer existing seams, as few as possible.
4. **Decisions.** What the user answered, what was settled for them, what is out of scope, what is decided later.
5. **Verification.** If the change has a running surface and the repo has no skill that drives the app, building one is the first piece of work.
6. **Size.** Fits one session: built directly. More than one context's worth: a big job, cut into tickets.

## Tickets, for a big job

- **Vertical slices,** each a narrow, complete path through every layer it needs, verifiable alone, sized for one fresh subagent.
- **Blockers listed** on every ticket. Prefactors come first.
- **Wide mechanical changes** (a codebase-wide rename) go as expand, migrate in batches, contract, so every ticket lands green.
- **Simple or complex.** Simple is mechanical and fully specified. Complex needs judgement, touches concurrency, or crosses several modules.

Each ticket holds what it makes work for the user, its acceptance criteria and its blockers. No file paths. Publish as [tracker.md](tracker.md) says.

## Stop

Show one screen: done means, what changes, the decisions, and any tickets with blockers and marks. Wait for the user's go. A reply that changes the plan updates it and counts as the go, unless it opens a new decision that is theirs. After the go, nothing waits on the user except a decision that is theirs or an action that cannot be undone.

**Done when** the plan is saved, every ticket is published with its blockers, and the user has given the go.
