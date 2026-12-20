---
name: plan
description: Write what will be built and how it will be proven, cut a big job into tickets, then show it as one intent and wait once for the user's approval. Runs after the open decisions are settled.
argument-hint: "[the work to plan]"
disable-model-invocation: true
---

# Plan

A plan the user can approve in one read, from the task, the code and the decisions already made. Don't interview. Write it to `plan.md` in the flow's folder:

1. **Asked for.** The request in the user's words, quoted or closely paraphrased. This is the scope.
2. **Done means.** One or two checks you can run or observe that show the work is finished. For a migration or a sweep, capture the starting state now.
3. **What changes.** First in the user's terms: what someone can do or see afterwards. Then the modules, interfaces and design sketch, in the glossary's terms. No file paths or code, except a prototype snippet that states a decision better than prose. Then acceptance criteria, each a checkable behaviour that traces to the request or to a decision the user made.
4. **Not doing.** One line each for what you considered and left out: extra features, options, settings, edge cases nobody asked about, refactors. The user can pull one in at the stop. When in doubt, it goes here.
5. **Test seams.** The public interface each test goes through. Prefer existing seams, as few as possible.
6. **Decisions.** What the user answered, what was settled for them, what is out of scope, what is decided later.
7. **Verification.** How the change will be driven: the endpoint, command, job or screen it touches. For a change with a screen, when the repo has no `verify-*` skill, put building one under **Not doing**. Pulled in, it is the first piece of work.
8. **Size.** Fits one session: built directly. More than one context's worth: a big job, cut into tickets.

## Tickets, for a big job

- **Vertical slices,** each a narrow, complete path through every layer it needs, verifiable alone, sized for one fresh subagent.
- **Blockers listed** on every ticket. Prefactors come first.
- **Wide mechanical changes** (a codebase-wide rename) go as expand, migrate in batches, contract, so every ticket lands green.
- **Simple or complex.** Simple is mechanical and fully specified. Complex needs judgement, touches concurrency, or crosses several modules.

Each ticket holds what it makes work for the user, its acceptance criteria and its blockers. No file paths. Publish as [tracker.md](tracker.md) says.

## Stop

Show the plan as one intent, in short bullets that stand alone:

- **Outcome:** what the user can do or see afterwards, and the done-means checks.
- **Changes:** the modules and interfaces, and for a big job each ticket with its blockers and its simple or complex mark.
- **Decisions:** `Confirmed:` for what the user answered or the code settles, `Proposed:` for what you settled for them, and one `Not doing:` line.
- **Verification:** the test seams and how the change will be driven, and what the user can try.

End with "Reply Build to build it.", run devflow's intent command and end the turn. A reply that changes the plan updates `plan.md` and gets a revised intent. Any reply that approves it, in any words, does.

**Done when** the plan is saved, every ticket is published with its blockers, and the user has approved the latest intent.
