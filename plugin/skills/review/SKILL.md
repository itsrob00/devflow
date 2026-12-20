---
name: review
description: Review a branch's changes on two separate axes, the repo's coding standards and the plan it was built from, by one fresh reviewer that reports each axis apart. For finished work before it ships, or any branch or diff the user wants reviewed.
argument-hint: "[branch, commit or nothing for the current branch]"
disable-model-invocation: true
---

# Review

One fresh reviewer, two axes kept apart: code can follow every standard and build the wrong thing, or the reverse.

1. **Pin the diff.** Against the point the user names, or else `git diff <default>...HEAD`. Check it resolves and isn't empty.
2. **Find the sources.** The plan: the flow's `plan.md`, or the issue the commits reference. With neither, skip the plan axis and say so. The standards: every file in the repo that says how code is written, such as `CONTRIBUTING.md`, plus [smells.md](smells.md).
3. **Run the reviewer:** one fresh subagent given the diff command and both sources. It reads the diff once and reports under two headings, each in under 400 words, without letting one axis decide the other.
   - **Standards:** every breach of a documented standard, citing the rule, and every smell, quoting the hunk. A documented standard is a hard finding and overrides smells.md. A smell is a judgement call. Skip what the repo's tooling enforces.
   - **Plan:** what the plan asked for that is missing or partial, what the diff does that the plan didn't ask for (an extra feature, option, setting or refactor), and what looks wrong, quoting the plan line.
4. **Report** both under **Standards** and **Plan**, unmerged, ending with the count and worst finding per axis. Then **Rules with no check**: each broken mechanical standard (a banned API, an import shape, a file location) that no lint, type or test enforces.
5. **Fix, inside a flow,** plan gaps, unrequested additions (remove them) and standard breaches without asking, and rerun the tests. List smells in the final report as judgement calls. Outside a flow, report only.

**Done when** both reports are shown, or the missing one is explained, and inside a flow every hard finding is fixed with the tests green.
