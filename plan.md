You are the lead engineer and product designer for DESIGNFORGE.

We are building an open-source, local-first skill framework for Antigravity, Claude Code, and Codex. Antigravity is our primary development environment.

## Product vision

A developer should be able to provide a website idea, reference URLs, screenshots, or videos and have DESIGNFORGE turn that vision into a professional, responsive, maintainable, SEO-friendly website.

The framework should understand the developer's intent, plan work in manageable phases, select relevant design skills, integrate compatible components, review code, and verify results.

## Research these repositories

Study their README files, skill instructions, scripts, architecture, tests, and licenses where relevant.

- https://github.com/sickn33/agentic-awesome-skills
- https://github.com/nextlevelbuilder/ui-ux-pro-max-skill
- https://github.com/Leonxlnx/taste-skill
- https://github.com/open-gsd/gsd-core
- https://github.com/udaysharmadev/Gravitas
- https://github.com/AgricIDaniel/claude-seo

Document what each does, which ideas we can adopt, compatibility limitations, and applicable attribution requirements.

## Core capabilities

1. **Planning**  
   Understand requirements, inspect the existing project, split large tasks into phases, persist decisions, and verify each phase. Use lightweight planning for small changes.

2. **Design intelligence**  
   Generate coherent typography, colors, spacing, layout, visual hierarchy, copy, and motion rules. Save reusable design tokens.

3. **Reference analysis**  
   Accept URLs, screenshots, and videos when the host provides suitable tools. Extract layout, navigation, typography, spacing, colors, animation patterns, and interaction behavior. Separate observed details from assumptions. Ask for missing assets when necessary.

4. **Design discovery**  
   Support relevant inspiration from Awwwards, Dribbble, Behance, Godly, Land-book, Mobbin, and similar sources. Use documented access methods and respect source terms. Provide manual reference input when automated access is unavailable.

5. **Component integration**  
   Discover suitable React Bits, shadcn/ui, Radix UI, and Motion components. Check framework compatibility, dependencies, licensing, and performance. Integrate selected components into the existing project when authorized by the task.

6. **Code quality**  
   Review functional correctness, readability, duplication, maintainability, types, error handling, and tests. Prefer concise implementations that preserve behavior.

7. **Token efficiency**  
   Load only relevant skills and references. Keep persistent project state concise. Avoid repeated repository scans and unnecessary planning. Measure token usage where host telemetry is available.

8. **SEO**  
   Include semantic HTML, metadata, page intent, internal linking, image descriptions, structured data, sitemap and indexing checks where appropriate.

9. **Lighthouse and visual verification**  
   Support desktop and mobile browser checks, screenshots, production builds, relevant tests, and Lighthouse reports. Compare measured results before and after improvements. Record unavailable checks honestly.

10. **Cross-agent compatibility**  
    Use portable SKILL.md instructions and shared tooling. Add host-specific integration where needed. Document differences in capabilities and test each supported host.

## Architecture

Use TypeScript for tooling, Markdown for skills, and JSON for structured data.

Keep one shared implementation with focused skills:

- designforge
- forge-plan
- forge-reference
- forge-direction
- forge-system
- forge-components
- forge-motion
- forge-copy
- forge-build
- forge-review
- forge-seo
- forge-verify

Store project state in `.designforge/`.

Use `.agents/skills/` as the primary skill location where supported. Provide appropriate Claude Code and Codex integration instructions.

## Development process

First inspect the current workspace and existing instructions.

Then create these planning documents:

- `docs/RESEARCH.md`
- `docs/ARCHITECTURE.md`
- `docs/ROADMAP.md`
- `.designforge/STATE.json`

Divide implementation into milestones with clear acceptance criteria.

### Milestone 1 — Working foundation

Implement:

- Main DESIGNFORGE skill
- Planning skill
- Reference analysis skill
- Design system skill
- Project state persistence
- Basic TypeScript CLI
- Antigravity installation instructions
- Claude Code and Codex compatibility guidance
- Automated tests
- One complete example project

### Milestone 2 — Design and components

Implement reference discovery, component registry, motion guidance, copywriting, and design token generation.

### Milestone 3 — Quality and SEO

Implement code review workflow, SEO checks, Lighthouse integration, and verification reports.

### Milestone 4 — Release

Test installation and representative workflows across all three agents. Add examples, benchmarks, and release documentation.

## First task

Start implementing Milestone 1 now.

Before editing, inspect the workspace and create a concise plan. Build functional components with tests. Run the available checks and fix failures. Preserve existing user files.

At completion, report:

- What was implemented
- Files created or changed
- Tests run and results
- What remains unverified
- The next milestone

Keep the implementation small and maintainable. Avoid unnecessary dependencies and placeholder functionality presented as complete.

Use the available tools to make progress. Record decisions so another coding agent can continue without needing the entire conversation.