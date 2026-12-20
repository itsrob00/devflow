---
name: check
description: Find what a change could break somewhere else, beyond its diff, and prove the one fact it is safe because of by running real code. For "what could this break" and any diff not yet trusted.
argument-hint: "[diff, branch or change]"
disable-model-invocation: true
---

# Check

Listing callers takes a search. The job is the breakage a search won't show, proven rather than argued.

## How sure are you

For each fact the change's safety rests on, go as far down as is cheap and say where you stopped: 1. you said so (worth nothing alone); 2. you pointed at a real `file:line` or the library's source; 3. you walked the failure step by step; 4. you ran a script or test against the real code that fails loudly if you're wrong; 5. you reproduced it in the running app. Step 4 is usually one small script that imports what the app ships.

## Steps

1. **Read the change:** the diff, the symbols it adds, changes and removes, and what it now does differently that the diff doesn't spell out.
2. **Find the one fact it is safe because of.** Most risky-looking changes are safe because of a single fact, such as "this only drops cache entries that are already dead". Spend your time here.
3. **Look where search stops:** a library's pinned source; async ordering, startup and teardown; JSON an API returns, a database column, a wire format, another program reading the same bytes, a feature flag, code three calls downstream.
4. **Rate each risk** with a real likelihood and cost. Keep confirmed risks apart from cleared ones. Never invent a caller or an API.
5. **Prove the one fact.** Write the script or test, run it, keep the output.

Hand back: what it does, including the non-obvious part; the safety fact with the step it reached and the proof, or "unproven"; each risk with how, where, how likely, how bad and how to check; what you cleared and why; and the cheapest test that would catch the real bug.

**Done when** the safety fact is stated with the output of a run that proves it, or the word "unproven".
