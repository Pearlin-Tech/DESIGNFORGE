# Lean code, rich result

Spend effort on what the visitor sees, not on code volume. Adapted from the MIT-licensed Ponytail skill by DietrichGebert, with one deliberate difference: a vague request here still gets a full, expressive page, not the smallest one.

Before writing code, stop at the first line that works:
1. The scaffold, an effect file or an existing component already does it. Use it unchanged.
2. The browser does it: sticky, scroll-snap, `:has()`, `<dialog>`, `<details>`, container queries, `clamp()`.
3. An installed dependency does it.
4. Write the least new code that fully works.

- Never add a library for one effect, a wrapper used once, or an option nobody asked for.
- One tokens block, one stylesheet per page type, one file per effect. Edit files in place; do not reprint them.
- Fix a bug where it starts, after checking who else uses that code.

Never cut to save lines: imagery, the signature effect, hover and focus states, phone layout, reduced motion, alt text, error states, input validation, or anything the user asked for.
