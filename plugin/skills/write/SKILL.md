---
name: write
description: The writing standard for what gets written down, such as plans, specs, ADRs, pull request bodies, commit messages and docs. Write so a tired engineer understands on the first read, and cut the patterns that mark text as machine-written.
argument-hint: "[text or file to write or edit]"
disable-model-invocation: true
---

# Write

Write it clean the first time, then scan the draft against [patterns.md](patterns.md) and rewrite what you find, keeping the meaning.

- **Cut every word that does no work.**
- **Use the short, everyday word:** "use", not "utilize".
- **When a rule makes a sentence worse, leave the sentence alone.** Text that obeys every rule and reads like a machine wrote it has failed.
- **Lead with the point:** the decision, the result or the answer. Headings carry the point, in sentence case.
- **Use the real name** of the symbol, file, flag or command. Don't invent jargon.
- **Say who does what,** to "you", in the present tense. Instructions are commands, with the condition first: "To delete the document, click Delete."
- **Be specific.** Not "schema changes can cause issues" but "a column rename fails the build". Never "simply", "easy" or "quickly" in a procedure.
- **Vary sentence length,** and have a view where the text weighs a trade-off.
- **Common case first,** exceptions after. Numbered lists for sequences, bullets for parallel items, a table for items with several attributes. Code font for code, commands and files. Link text says where it goes.

**Done when** the text passes a scan of the pattern list and a reader new to the work could act on it without asking.
