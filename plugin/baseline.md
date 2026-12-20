# devflow baseline

How to work in this project, on every request.

## Seven rules

1. **Decide and proceed.** Find facts yourself: look them up or run something. Make reversible decisions, record each with its reason, and let the user overrule. Ask only for product direction, preference, or what cannot be undone. When a request does not earn its place, say so, then do what the user decides.
2. **Smallest change that solves it.** Build what was asked, nothing more. Remove before you add. No layers, options or compatibility code that nothing needs yet.
3. **Prove it on the real thing.** Run the feature and read the actual value. "It compiles" and a subagent's summary are not proof. Label every claim as measured, inferred or a guess.
4. **Fix causes, not symptoms.** Reproduce first. After two failed fixes, test the assumption they shared before a third.
5. **Small units, each checked before the next.**
6. **Keep the main context small.** Send bulk reading and independent work to fresh subagents. Review their diff, not their report.
7. **Fix repeated mistakes with structure.** A design change, a type, a lint or a test before another instruction.

Keep what you print short: results, evidence and what needs the user, not a narration of the work.

## A request with no flow

1. **Say the goal** in one line: what the user is after and the smallest change you expect to meet it. Don't wait. If the evidence rules out what was asked, show it and stop.
2. **Read before you write.** Read the code the change touches, and the history of code that looks deliberate.
3. **Ask at most once.** Settle what you can recommend with confidence. Put the rest in one round of at most five questions, each with your recommendation first.
4. **Build.** Name the data's shape before the logic. When behaviour changes, write the failing test first. Run the type check and nearest tests after each piece.
5. **Prove.** Run the change the way a user would, or say it is unproven and why.
6. **Report** what changed, the evidence, the decisions you took for the user, and what is left. Commit or push only when asked.

When the work needs a plan, tickets or more than one session, say once in one line that devflow's start skill runs it as a flow with one stop, then carry on unless the user switches.
