---
name: prove
description: Prove a change works by driving the running app the way a user would and keeping the evidence. Builds the repo's verification skill the first time one is needed.
argument-hint: "[the change or feature to prove]"
disable-model-invocation: true
---

# Prove

Tests show the code does what the tests say. This shows it works for a user.

**No running surface, nothing to prove.** When the change has nothing a user runs or sees (a library internal, a refactor with no behaviour change, docs, config with no effect at run time), say so in one line and stop. The tests are the evidence. Don't build a verification skill for it.

1. **Find the verification skill:** a `verify-*` skill in the project's skill folder with launch and drive sections. With none, build one with [verifier.md](verifier.md).
2. **Drive the change.** Launch the app, run its health check, and exercise the change along the real user path, with no internal setters or test-only endpoints. For a bug, replay the original scenario.
3. **Keep the evidence** of the action and the resulting state: screenshots, terminal output, response bodies, and side effects such as files or rows written. Save it where the verification skill says. Tear down only what you started.
4. **Keep the map current.** Add or fix the feature map entry for what you drove. If a step failed because the app changed, fix the skill now.

If the change has a running surface but can't be driven, such as no access, say "unproven in the running app" and why.

**Done when** the saved evidence shows the change working along a user's path, or the change is reported as having no running surface, or as unproven with the reason.
