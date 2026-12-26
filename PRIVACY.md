# Privacy & Data Handling

DESIGNFORGE is a **local-first** CLI and skill framework.

## What DESIGNFORGE Does

- **Reads and writes locally** inside the target project's `.designforge/` directory (`STATE.json`, `BRIEF.json`, `REFERENCES.json`, `ASSETS.json`, `DESIGN_SYSTEM.json`, and optional `cache/`).
- **Runs optional local subprocesses** when requested:
  - Python 3.10+ (standard library only) for local catalog search, recommendations, profiles, visual audits, motion planning, and creative planning.
  - Local `ffmpeg`/`ffprobe` (if installed) for `reference analyze-video`.
  - Local Google Chrome/Chromium (if installed) via localhost CDP for `verify browser` and `verify lighthouse`.
- **Does not** collect telemetry, phone home, upload project files, or include analytics SDKs.

## External Interactions (Initiated Only by the Host Agent or User)

- When you use a coding agent (Antigravity, Codex, Claude Code, Cursor), your prompts and any files/screenshots you ask the agent to read are governed by that host's privacy policy.
- `reference discover` returns static catalog URLs without making network requests. If you ask your host agent to browse a URL or generate imagery with an external provider, those requests go through the host agent's tools.
- Never paste API keys, license keys, or private credentials into chat or `.designforge/` records.

## Question gate ledger

When the optional Claude Code hooks are installed and the gate is on, your prompts and question answers (first 1,000 characters each) are appended to `.designforge/ledger.jsonl` in your project. It is used to check that recorded answers came from you, stays on your machine, and is listed in `.designforge/.gitignore`. Delete the file at any time.
