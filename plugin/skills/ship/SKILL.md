---
name: ship
description: Write the pull request body for finished work, with a visual summary, before-and-after evidence, the decisions taken for the user and the merge risk. Then open the pull request.
argument-hint: "[branch or nothing for the current branch]"
disable-model-invocation: true
---

# Ship

A body a reviewer takes in at a glance: no preamble, brief prose, the glossary's terms. If the repo has a pull request template, fit these sections under its headings.

```markdown
## Summary

<one visual, with a line or two of text>

## Evidence

- **Before:** <output, screenshot or failing test>
  **After:** <output, screenshot or passing test>
- **Safe because:** <the fact, and the run that proves it, or "unproven">
- **In the running app:** <what was driven and what it showed, or "unproven" and why>

## Decisions taken for you

- <decision>: <why>

## Merge danger

**Door:** <one-way or two-way>
**Blast radius:** <one word, then what could be affected>
```

- **Summary.** The smallest view that makes the point, from [visuals.md](visuals.md).
- **Evidence.** Paste real output already gathered: a screenshot for a visible change, else the test that failed and now passes, or command output. Drop a line with nothing behind it rather than describe a check you didn't run. A screenshot on disk must be uploaded: link it if hosted, else give the user its path to drag in.
- **Decisions taken for you.** The agent's decisions from the decision list, each with its reason, so the user can overrule them. Drop the section when there are none.
- **Merge danger.** A one-way door is destructive or hard to reverse, such as a data migration or a public interface. The blast radius names what beyond the diff could be affected.

The commit message says what changed and, for a bug, the confirmed cause. Push the branch, or when pushing is blocked give the user the exact command. Open the pull request with the body from a file.

**Done when** the pull request is open with all four sections filled from real evidence, or the user has the push command and the body file.
