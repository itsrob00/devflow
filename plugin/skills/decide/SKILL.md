---
name: decide
description: Settle the open design decisions for a task. Finds facts itself, takes the decisions it can recommend with confidence, and asks the user once for the ones that are theirs. Run as a full interview when the user asks to be grilled.
argument-hint: "[the task or plan to decide on]"
disable-model-invocation: true
---

# Decide

Settle what the plan needs, taking as little of the user's time as the decisions allow.

1. **Map.** List the open decisions and what each depends on, for yourself. Start with the destination: what the user asked for, in their words, and what finished looks like for that. Everything else is out of scope until the user pulls it in.
2. **Find facts.** A question with an answer is never the user's. Look it up in the code or docs, or run the quickest throwaway that shows it. Start slow reading in the background, all at once, and carry on.
3. **Sort.** A decision is the user's when it changes scope or what the product does, is costly to undo, is a matter of preference, or has no clear best answer. The rest are yours: take them, each with its reason. Adding something the user didn't ask for (a feature, an option, a setting, a refactor) is never yours. Recommend leaving it out unless what they asked for can't work without it.
4. **Ask once.** One round, at most five questions, each with your recommendation first, worded so "yes" accepts it. Use multiple choice where the agent supports it (Claude Code's `AskUserQuestion`). With more than five, ask the five that change the most and settle the rest as "decided for you, was yours to make". An addition is never settled for them: it stays out and goes on the plan's **Not doing** list. Ask again only if an answer opens a new decision that is the user's. A decision only building can reveal goes on a **decide later** list.
5. **Record.** One line per decision in `decisions.md` in the flow's folder: the decision, why, a pointer to the evidence, and who made it. Append only: a changed decision gets a new line naming the one it replaces. With no flow, keep the list in the conversation. Write glossary terms and ADRs as [records.md](records.md) says, without asking.

Hand the plan what the user answered, what you settled, what is out of scope, and what is decided later.

**Done when** every decision on the map is answered, settled or on the decide later list, and each has its line.

## The full interview

When the user asks to be grilled, every decision is theirs. Ask in numbered rounds, each with every question whose prerequisites are settled and your recommendation for each. Still find facts yourself. Stop when none are left, or the user says to take your recommendations for the rest.
