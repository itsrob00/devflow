---
name: understand
description: Read the code around a task or question and say how it works, where a change belongs and what could bite. For unfamiliar code before changing it, and for "how does X work" or "why is X this way".
argument-hint: "[task or question]"
disable-model-invocation: true
---

# Understand

## 1. Scope

Say in one line what you take the task to cover. Don't ask: the user can redirect.

## 2. Read

- **Narrow** (one function, module or utility): read it yourself in one pass. When in doubt, it is narrow.
- **Wide** (a subsystem across modules or services): give two to four angles to fresh subagents that only read and report files, functions and flow. Merge their reports, and where two disagree, read the code and settle it.

Read any `GLOSSARY.md` and ADRs under `docs/adr/` that touch the area, and use their terms.

## 3. History, when it matters

For a regression, or before changing code that looks deliberate (a guard, a retry, a threshold, a workaround), read how it got this way: `git blame -L <start>,<end> <file>`, `git log --follow -p -- <file>`, and the pull requests and issues the commits link. Stop when you can say what it protects, or that the history doesn't say.

## 4. Answer

Inside a flow, three or four lines: how it works, where the change belongs, what could bite. When the area does one thing more than one way, name the way to follow and the ones not to copy.

Asked directly, cover what applies: an overview, the key types or concepts, how it works step by step with files and functions (a diagram when several parts talk), where to start reading, and what could bite.

Keep what you read apart from what you infer, and label the inference. A search that finds nothing is an answer. Never invent a caller, an API or a reason.

**Done when** you can name the file and function where the change belongs, or have answered the question, with every claim marked read or inferred.
