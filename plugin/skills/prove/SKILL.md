---
name: prove
description: Prove a change works by driving the running app the way a user would and keeping the evidence. Builds the repo's verification skill the first time one is needed.
argument-hint: "[the change or feature to prove]"
disable-model-invocation: true
---

# Prove

Tests show the code does what the tests say. This shows it works for a user.

**No running surface, nothing to prove.** When the change has nothing a user runs or sees (a library internal, a refactor with no behaviour change, docs, config with no effect at run time), say so in one line and stop. The tests are the evidence. Don't build a verification skill for it.

1. **Pick the surface the change touches,** not the app's main one. An endpoint: call it and keep the response. A command: run it and keep the output. A job or worker: trigger it the way production does and read what it stored. A page or screen: drive it in the UI. Start only what that path needs.
2. **Find the verification skill:** a `verify-*` skill in the project's skill folder. Use it when it covers this surface. Build one with [verifier.md](verifier.md) only when the user pulled it in at the plan's stop. Otherwise drive the change once by hand and write no files to the repo.
3. **Drive the change** along the real path, with no internal setters or test-only endpoints. For a bug, replay the original scenario.
4. **Keep the evidence** of the action and the resulting state: screenshots, terminal output, response bodies, and side effects such as files or rows written. Save it where the verification skill says, or in the flow's folder. Tear down only what you started.
5. **Keep the map current,** when a verification skill was used: add or fix the feature map entry for what you drove. If a step failed because the app changed, fix the skill now.

If the change can't be driven because of something it didn't touch (no access, a missing secret, a service that won't start), say "unproven in the running app" and why. Don't fix the setup to get there.

**Done when** the saved evidence shows the change working along a user's path, or the change is reported as having no running surface, or as unproven with the reason.
