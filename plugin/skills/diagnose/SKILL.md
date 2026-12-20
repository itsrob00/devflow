---
name: diagnose
description: Diagnosis loop for bugs and performance regressions. Builds a fast pass-or-fail signal for the bug first, then reproduces, tests ranked hypotheses, fixes with a regression test and cleans up. For anything broken, throwing, failing or slow.
argument-hint: "[the bug]"
disable-model-invocation: true
---

# Diagnose

Skip a phase only when you can say why. Read `GLOSSARY.md` and the ADRs for the area if they exist.

**Redact every secret** in commands, output and captured artifacts you show: write `<REDACTED>`. Keep credentials in env vars, and quote only the lines of a capture that carry the signal. If redacted output isn't enough, say so and ask the user.

## Phase 1: Build a feedback loop

This is the skill. With a command that goes red on this bug, you will find the cause. Without one, reading code won't save you. Spend most of your effort here.

Ways to build one, roughly in this order: a failing test at whatever seam reaches the bug; a curl script against a dev server; a CLI run diffed against a known-good snapshot; a headless browser script; a captured request or event log replayed in isolation; a throwaway harness of one service with mocked deps; a property or fuzz loop for "sometimes wrong"; a `git bisect run` harness between a good and a bad state; a differential run of old against new. Last resort, when a human must click: drive them with `scripts/human-loop.template.sh`.

Then tighten it: faster (narrow the scope, skip unrelated setup), sharper (assert the exact symptom, not "didn't crash"), deterministic (pin time, seed randomness, isolate files and network). For a flaky bug, raise the reproduction rate: loop the trigger, add stress, narrow timing windows. 50% is debuggable, 1% isn't.

If you can't build a loop, stop and say what you tried. Ask for access to an environment that reproduces it, a redacted capture (HAR, logs, recording), or permission for temporary production instrumentation. Don't hypothesise without a loop.

**Done when** you have run one command, shown with its redacted output, that drives the real code path and asserts the user's exact symptom, gives the same verdict every run, takes seconds, and runs unattended. Reading code to build a theory before it exists is the failure this skill prevents.

## Phase 2: Reproduce and minimise

Run the loop and confirm it shows the failure the user described, not a nearby one, and capture the exact symptom. Then cut inputs, callers, config, data and steps one at a time, rerunning after each cut.

**Done when** the loop is red and every remaining element is load-bearing: removing any one turns it green.

## Phase 3: Hypothesise

Write three to five ranked hypotheses before testing any. Each states its prediction: "If X is the cause, changing Y makes the bug go away." One you can't predict from is a vibe: sharpen or drop it. Show the list to the user as a progress note, not a question, and start testing. Follow any re-ranking they send.

After two failed fixes, stop. Write down the assumption both shared and test it before a third.

## Phase 4: Instrument

Each probe tests one prediction and changes one variable. Prefer a debugger or REPL, then targeted logs at the boundaries that tell hypotheses apart. Never log everything and grep. Tag every debug log with one prefix, such as `[DEBUG-a4f2]`, so cleanup is one grep.

For a slowdown, measure a baseline first (a timing harness, a profiler, a query plan), then bisect. Vet every number with [perf.md](perf.md) before you trust or report it.

## Phase 5: Fix and regression test

A regression test needs a seam that exercises the real bug pattern as it happens at the call site. A shallower one gives false confidence. If none exists, that is the finding: report that the code's structure keeps the bug from being locked down.

1. Turn the minimised repro into a failing test at that seam and watch it fail. If you forced the red by changing code or a fixture, diff against a clean copy to prove the change landed.
2. Fix at the first place the system went wrong, not where the symptom showed. A guard is a fix only when the state it handles is legitimate.
3. Watch the test pass, then rerun the phase 1 loop on the original scenario.

## Phase 6: Clean up

- [ ] The original repro no longer reproduces.
- [ ] The regression test passes, or the missing seam is reported.
- [ ] No `[DEBUG-` prefix is left (grep it).
- [ ] Throwaway prototypes are deleted.
- [ ] The confirmed cause is in the commit or pull request message.

**Done when** every box is ticked, or the one that can't be is explained.
