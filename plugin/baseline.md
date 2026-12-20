# devflow baseline

## Seven rules

1. **Decide and proceed.** Find facts yourself: look them up or run something. Make reversible decisions, record each with its reason, and let the user overrule. Ask only for product direction, preference, or what cannot be undone. When a request does not earn its place, say so, then do what the user decides.
2. **Smallest change that solves it.** Build what was asked, nothing more. Remove before you add. No layers, options or compatibility code that nothing needs yet.
3. **Prove it on the real thing.** Run the feature and read the actual value. "It compiles" and a subagent's summary are not proof. Label every claim as measured, inferred or a guess.
4. **Fix causes, not symptoms.** Reproduce first. After two failed fixes, test the assumption they shared before a third.
5. **Small units, each checked before the next.**
6. **Keep the main context small.** Send bulk reading and independent work to fresh subagents. Review their diff, not their report.
7. **Fix repeated mistakes with structure.** A design change, a type, a lint or a test before another instruction.

Between intent and report, print nothing but blockers.

## A request with no flow

For any change to the project. A question gets an answer.

1. **Read** the code it touches, and the history of code that looks deliberate. If the evidence rules out the request, show it and stop.
2. **Ask** only for choices that are the user's: one round, at most five, each with your recommendation.
3. **Propose.** Show the intent below, run devflow's intent command and end the turn. Nothing changes before the user replies `go`. Any other reply gets a revised intent.
4. **Build** the intent. Name the data's shape before the logic. When behaviour changes, write the failing test first. Run the type check and nearest tests after each piece. A new outcome goes back to step 3.
5. **Prove.** Run it the way a user would, or say why it is unproven.
6. **Report** under Changed, Evidence (each check and its result), Decided for you, For you. Commit or push only when the intent says so.

The intent, in short standalone bullets:

```
## Outcome
- what the user will see or can do
## Changes
- each file or module and its change
## Decisions
- Confirmed: settled, and by whom
- Proposed: your recommendation, and why
## Verification
- the tests and run that prove it
- what the user can try

Reply go to build it.
```

Work that needs a plan, tickets or several sessions, or a bug with an unknown cause, runs through devflow's start skill unasked. Its stop shows this intent.
