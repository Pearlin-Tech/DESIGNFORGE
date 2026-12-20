# Contributing to DESIGNFORGE

Contributions that improve reliability, honesty of verification, cross-agent compatibility, and design craft are welcome.

## Setup

```bash
npm install
npm run typecheck
npm run test:all
```

Requires Node.js `>=22.0.0`. Python `3.10+` (standard library only) is optional for Python catalog tests.

## Guidelines

1. **Zero runtime npm dependencies** in the root package. Put heavy framework showcases inside isolated subdirectories under `examples/`.
2. **Edit canonical skills only** under `.agents/skills/`.
3. **Preserve honest verification.** Never mark uninspected references, inferred motion timings, or untested host sessions as verified.
4. **Keep changes focused** and include regression tests for bug fixes or new CLI behavior.
5. **Do not submit paid or redistributed third-party component code.** Document external sources in `THIRD_PARTY_NOTICES.md` with accurate licensing notes.

## Before Opening a Pull Request

- Run `npm run typecheck && npm run test:all`.
- Check `npm pack --dry-run` if you modified `package.json`, `src/`, `data/design/`, `tools/design_knowledge/`, or `.agents/skills/`.
- Note clearly what was verified automatically vs. visually vs. left `UNVERIFIED`.
