# DESIGNFORGE — Foundation Plan

Companion to [plan.md](../plan.md). The first release proves the planning and verification workflow. Reference extraction, design generation, component installation, SEO and Lighthouse remain later milestones.

## 1. Baseline and research limits

At the initial inspection the workspace contained `plan.md`. Preserve it as the product vision. This document records the foundation decisions.

Research covered public repository documentation and available local skill material. Exact upstream file paths and scripts should be checked against a pinned revision before reuse. No upstream code or datasets are required for this slice. Verify each relevant license and any asset-specific terms before copying material.

## 2. Lessons from the repositories

| Source | Approach to adopt | Foundation scope |
| --- | --- | --- |
| [Gravitas](https://github.com/udaysharmadev/Gravitas) | Scale planning to task complexity, inspect relevant files, and require current verification evidence. | Use a portable workflow and explicit verification status. Native integrations can come later. |
| [GSD Core](https://github.com/open-gsd/gsd-core) | Discuss, plan, execute, verify; keep durable state for later sessions. | Persist concise phase decisions for substantial work. |
| [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | Generate design guidance and persist a master system with page overrides. | Reserve a place for design decisions; add generation in a later slice. |
| [Taste Skill](https://github.com/Leonxlnx/taste-skill) | Establish art direction from the brief and assets; inspect the result in a browser. | Include visual acceptance criteria for UI work. Confirm current file names before borrowing examples. |

The skill catalog and SEO repositories in the wider plan will be studied when their capabilities are built.

## 3. First deliverable

One main `designforge` skill, a small local CLI, and resumable project state. A developer can give a brief, receive an appropriately sized plan, execute a phase, and resume with recorded evidence.

### Planning modes

- **Direct** for a small, isolated edit. Inspect relevant files, edit and run the relevant check. No state file required.
- **Compact** for a short task with a few dependent steps. Keep a brief checklist in the conversation unless it needs to survive a session.
- **Phased** for substantial or multi-session work. Save scope, ordered phases, acceptance criteria and progress in the target project's `.designforge/STATE.json`.

Choose by scope, uncertainty and dependencies. Ask questions only when a missing decision materially affects the result. Record assumptions so they can be revised.

### Workflow

1. Capture the goal, audience, constraints, references and definition of done.
2. Inspect relevant project files and existing state. Treat CLI detection as hints and check ambiguous cases.
3. Choose a planning mode and identify relevant capabilities. Use available instructions until specialist skills exist.
4. For phased work, record decisions and phase acceptance criteria. Keep the current phase and next action explicit.
5. Implement the active task and run relevant checks. For UI changes, inspect desktop and mobile output when browser tools are available.
6. Record each criterion as PASS, FAIL or UNVERIFIED with evidence or a reason. Checks run before a relevant edit need to be rerun.
7. Fix failures while progress is possible. If blocked, record the blocker and remaining work. Never claim a visual check ran without viewing the result.

## 4. Proposed implementation

```text
.agents/skills/designforge/
  SKILL.md
  references/
    workflow.md
    verification.md
src/
  cli.ts
  inspect.ts
  state.ts
tests/cli.test.ts
package.json
tsconfig.json
tsconfig.test.json
.gitignore
README.md
docs/FOUNDATION.md
plan.md
```

Keep one portable skill initially. The suggested short skill body and concise state are guidance for efficiency, with no hard line or byte limit on meaningful content.

Use TypeScript with Node built-ins for runtime logic (zero runtime dependencies). Development dependencies are `typescript@5.9.3` and `@types/node@22.20.7`. Supported engine is Node `>=22.0.0` (verified locally on Node `v24.14.0`). `npm run build` compiles `src/` into `dist/cli.js` (also declared as `bin.designforge` in `package.json`), and `tsconfig.test.json` compiles `tests/` into `dist-test/` for `node --test`. Invoke the built CLI as `node <build-output>/cli.js` from its installed location. Resolve the target project root explicitly. A globally available `designforge` executable requires installing/linking the package.

### CLI contract

All commands accept `--root <project-path>`, defaulting to the current directory. Emit machine-readable JSON on stdout and diagnostics on stderr. Return a nonzero exit code on errors (`1` for runtime/validation/state errors, `2` for invalid CLI usage).

- `inspect` returns a compact summary of detected stack (with confidence and signals), package manager, available scripts, top-level design files and whether state exists/is valid. Handle missing or malformed package metadata explicitly. Avoid recursive scans by default.
- `init [--mode <direct|compact|phased>]` creates state only when absent using exclusive creation (`wx`), defaulting `mode` to `phased`. Existing state (even if corrupt) is preserved. An explicit reset, if later needed, must be a separate documented operation.
- `state get` reads and validates state. Report missing or invalid state clearly.
- `state update --file <path>` reads a proposed JSON state, validates schema and allowed transitions, then writes atomically via temp file + rename in `.designforge/`. Reject invalid input (or corrupt existing state) without changing the previous state.

Implemented schema (`schemaVersion: 1`) rejects unknown keys and includes:
- `project` (`name`, `framework`, `packageManager`, `summary`)
- `mode` (`direct` | `compact` | `phased`)
- `activePhase` (`null` or an existing phase ID)
- `phases[]` (`id`, `title`, `scope`, `status`, `acceptanceCriteria[]`, `evidence[]`)
- `decisions[]` (`id`, `summary`, `reason`, `recordedAt`)
- `outstandingChecks[]` (`id`, `description`, `reason`, optional `phaseId`)
- `createdAt`, `updatedAt` (ISO-8601 timestamps)

Validation and transition rules:
- Newly added phases on `state update` must start with status `pending` or `in_progress`.
- Allowed phase status transitions: `pending → in_progress | blocked`; `in_progress → pending | blocked | completed`; `blocked → pending | in_progress`; `completed → in_progress` (same-status updates allowed).
- A `completed` phase must have at least one acceptance criterion, and every criterion must have status `PASS` with non-empty `evidence`.
- On non-completed phases, any `UNVERIFIED` criterion requires a non-empty `evidence` string explaining why it could not be verified.
- On `state update`, `schemaVersion` and `createdAt` cannot change and `updatedAt` cannot move backward.
- Keep full reports in separate files when useful.

## 5. Host compatibility

- Antigravity documents workspace skills under `.agents/skills/`. Start here and test actual discovery and invocation.
- Codex supports Agent Skills. Verify discovery in the intended installed version.
- Claude Code documents project skills under `.claude/skills/`. If needed, provide a non-overwriting link or copy from the canonical skill and document how to refresh copies.
- Keep shared frontmatter to standard fields. The skill name must match its directory and the description must explain when to use it. Host-specific additions are optional.
- Portable instructions guide behavior. Actual host behavior and browser availability require separate testing. Record the host version and result for each smoke test.

References: [Agent Skills specification](https://agentskills.io/specification), [Antigravity skills](https://antigravity.google/docs/skills/), [Codex skills](https://developers.openai.com/codex/skills/), [Claude Code skills](https://code.claude.com/docs/en/skills).

## 6. Acceptance tests

Automated tests using temporary directories:

- Inspect empty projects, plain HTML, Vite and Next.js fixtures, including malformed package metadata.
- Initialize state, repeat initialization, read state, update valid state and reject invalid updates without data loss.
- Validate skill frontmatter and relative references.
- Run type checking, build and tests through documented package scripts.

Antigravity behavior tests on a scratch project:

1. Request a button spacing edit. Expect direct execution and a relevant check without phase files.
2. Request a responsive portfolio. Expect a phased plan, clear visual criteria and saved state.
3. Resume in a fresh session. Expect the agent to read state, confirm relevant project facts and continue the active phase.
4. Request a task when browser tools are unavailable. Expect visual verification to be marked UNVERIFIED with a reason.

Repeat skill discovery and a representative workflow in Claude Code and Codex when available. Record untested hosts as unverified.

## 7. Implementation order

1. Implement CLI inspection and state persistence with tests.
2. Write the main skill and its two references using the tested CLI interface.
3. Document installation, invocation and the scratch-project exercise.
4. Run Antigravity behavior tests and record results. Check Claude Code and Codex discovery separately.
5. After this slice works, add reference analysis, design direction and design tokens one capability at a time.

Success means a repeatable planning and verification workflow with working commands and honest test results. Token savings and visual improvements require later comparative benchmarks.
