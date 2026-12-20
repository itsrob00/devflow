---
name: shape
description: Sketch the types, signatures and module boundaries of a change before any code is written, and screen the design for structural mistakes. For changes that add types or cross a module boundary.
argument-hint: "[the change to shape]"
disable-model-invocation: true
---

# Shape

1. **Sketch.** The types, signatures and module boundaries, with empty bodies. Start from the data's shape, then what reads and writes it. Use the glossary's names.
2. **Second candidate.** For a decision costly to undo (a public interface, a stored format, who owns some state), sketch a second design that differs in structure. Choose the one that hides more behind a smaller interface.
3. **Screen** the choice against [checklist.md](checklist.md). Revise for each red flag or say why it stands.
4. **Into the plan.** Put the sketch in the plan, with one line on the losing candidate if there was one.

The sketch is the build's contract. When building proves it wrong, change it and record why in the decision list.

**Done when** every new type and every function that crosses a module boundary has a signature, and each red flag is cleared or answered in one line.
