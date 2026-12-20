---
name: build
description: Build approved work test-first. Builds a plan directly in the session, or works a big job's tickets through fresh subagents on one branch. Runs after the user approves.
argument-hint: "[plan, spec or ticket]"
disable-model-invocation: true
---

# Build

The plan and its sketch are the contract. Test as [testing.md](testing.md) says. Record every decision you take, and every deviation from the plan, in the decision list. Build only what the acceptance criteria need. An idea found while building goes in the decision list as a suggestion for the final report, not into the code.

The code you write is what the next agent copies. Follow the way the plan or the code's notes name, not the nearest example. Add no use of a deprecated API and no workaround: when the right way is missing, record it as a decision.

## Direct, for a plan with no tickets

1. Write a failing test for the next behaviour at an agreed seam, then only the code that passes it.
2. Run the type check and nearest tests after each slice. Don't start a slice on red.
3. Run the full suite once at the end, and commit on the flow's branch.

**Done when** every acceptance criterion has a test that passed in a run you saw, and the full suite is green.

## Delegated, for tickets

You own one branch for the job. Tickets are a graph: at any moment some are unblocked.

1. **Hand out.** Each unblocked ticket goes to a fresh subagent in its own worktree, detached at the job branch's tip (`git worktree add --detach .devflow/worktrees/<ticket>`), so no ticket branch needs force-deleting. Up to `subagent_count` at once. The brief is one line of goal and pointers to the plan, the ticket and testing.md, not their contents. The subagent runs the type check and nearest tests, and leaves the full suite to you.
2. **Model.** With `subagent_model` at `auto`, simple tickets get the fast model and complex ones the strong model (Sonnet and Opus on Claude Code). Any other value is used for all.
3. **Verify before merging.** A report is not evidence. Read the diff, bring the job's branch into the worktree, and run the full suite there.
   - **Verified:** `git merge --squash <its last commit>`, commit, mark the ticket done, remove the worktree.
   - **Not verified or inconclusive:** a fresh subagent gets the brief plus what failed. If the diff is right and only the suite failed, send it back to the same subagent when you can resume it.
4. **Keep going.** Start what the merge unblocked. A merge conflict goes to a fresh subagent.
5. **Park, don't stop.** A ticket needing the user's decision is parked with its question while the rest continue. Bring parked questions together, when nothing else can move or several have gathered.
6. **Finish.** Run the full suite on the job's branch unless the last ticket's run covered the same code, and remove the worktrees.

The tickets' statuses are the record. A later session resumes from them, not from memory.

**Done when** every ticket is done or parked with its question, the branch holds one commit per ticket, and the full suite is green on it.
