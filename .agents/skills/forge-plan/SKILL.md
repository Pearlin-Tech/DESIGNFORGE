---
name: forge-plan
description: >-
  Plan a website section by section before building: which part does what, its
  scroll and hover animation, small previews, references and reused components.
  Runs the reference, director, builder and critic roles. Use for any new site,
  redesign, or "make it more creative".
license: Apache-2.0
metadata:
  version: "0.1.0"
---

# DESIGNFORGE Plan

Seven jobs, done in order, each handing a file to the next. With sub-agents (Claude Code: the agents installed with DesignForge) give each job its own; otherwise do them one at a time and do not skip ahead.

| Job | Does | Hands over |
| --- | --- | --- |
| Reference scout | Studies live sites and open-source components | `.designforge/REFERENCE_BRIEF.md` |
| Creative director | Decides every section | `.designforge/PLAN.json` (`plan check` passes) |
| Motion choreographer | Timing, hover and small previews per section | the plan, filled in |
| Copywriter | Words from the user's facts | the plan's `content` |
| Media producer | Pictures, video and 3D with licences | `assets/` and `CREDITS.md` |
| Builder | Builds exactly that, one section at a time | the site and `CREDITS.md` |
| Critic | Judges against plan and references, harshly | `.designforge/REVIEW.md` |

```bash
node <cli> plan new --query "<request>" --root <project>
node <cli> plan check --root <project>
node <cli> plan show --root <project>
```

The role instructions are in [roles](./references/roles.md). Effects seen in shared reels: `data/director/reels.json`. Components and their licences: `data/director/libraries.json`. Reusing an open-source component inside the user's site is good practice when its licence allows and it is credited; copying another company's site code, artwork or text is not allowed.

## What makes a section creative

- A job first: what should the visitor feel or do here?
- One surprise, tied to the subject, not a stock effect.
- A small preview that rewards looking: a thumbnail at the cursor, a peek of the next section, a live count, a tiny player, a label that follows.
- A change of pace from the section above.

In replies, call this work **DESIGNFORGE Plan**.
