# Privacy & Data Handling

DESIGNFORGE is a **local-first** CLI and skill framework.

## What DESIGNFORGE Does

- **Reads and writes locally** inside the target project's `.designforge/` directory (`STATE.json`, `BRIEF.json`, `REFERENCES.json`, `ASSETS.json`, `DESIGN_SYSTEM.json`, and optional `cache/`).
- **Runs optional local subprocesses** when requested:
  - Python 3.10+ (standard library only) for local catalog search, recommendations, profiles, visual audits, motion planning, and creative planning.
  - Local `ffmpeg`/`ffprobe` (if installed) for `reference analyze-video`.
  - Local Google Chrome/Chromium (if installed) via localhost CDP for `verify browser` and `verify lighthouse`.
- **Does not** collect telemetry, upload project files, or include analytics SDKs.
- **Does** make two kinds of background download, listed below. Neither sends anything about you or your project.

## Background downloads

| What | When | Why |
|---|---|---|
| `registry.npmjs.org/@pearlin/designforge/latest` | at most once a day | to tell you when an update is out |
| RSS feeds of `onepagelove.com` and `minimal.gallery` | at most every 3 days | to know which sites are new |

They run in a separate process after `direct`, `scaffold`, `gate` or `inspect`. Like any web request they reveal your IP address to those servers. Only entry addresses and category words are kept, never titles or descriptions. Set `DESIGNFORGE_OFFLINE=1` (or run under `CI`) to turn them off. Following a fresh entry with `research visit` opens that gallery page and the site it links to.

## Taste

`~/.designforge/taste.json` records which effects and colour look survived in pages that passed `proof` (projects are identified by a hash, not a path), how often you asked for things such as "slower" or "bolder", and reference sites with the idea taken from them. Your words are not stored. `fresh.json` and `version.json` sit beside it. Delete any of them at any time.

## Other skills

`direct` reads the names and first lines of other skills installed on this machine to suggest partners. Only their folder names are printed.

## External Interactions (Initiated Only by the Host Agent or User)

- When you use a coding agent (Antigravity, Codex, Claude Code, Cursor), your prompts and any files/screenshots you ask the agent to read are governed by that host's privacy policy.
- `reference discover` returns static catalog URLs without making network requests of its own. If you ask your host agent to browse a URL or generate imagery with an external provider, those requests go through the host agent's tools.
- Never paste API keys, license keys, or private credentials into chat or `.designforge/` records.

## Question gate ledger

When the optional Claude Code hooks are installed and the gate is on, your prompts and question answers (first 1,000 characters each) are appended to `.designforge/ledger.jsonl` in your project. It is used to check that recorded answers came from you, stays on your machine, and is listed in `.designforge/.gitignore`. Delete the file at any time.

## Lessons and page visits

`proof` and `learn add` store short design rules in `~/.designforge/lessons.json`, shared by your projects on this machine. Prompts and page content are not stored there. Delete the file at any time. `research visit` opens the address you give it in a temporary Chrome profile, like any visitor; that site and the services it uses can see the visit.
