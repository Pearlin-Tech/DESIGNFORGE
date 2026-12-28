# DESIGNFORGE commands

Available commands (all accept `--root <project-path>`, defaulting to cwd; JSON on stdout, diagnostics on stderr, exit `1` on errors and `2` on invalid usage):

```bash
node <cli> direct --query "<request>" [--look <name>] [--technique <name>]
node <cli> scaffold --query "<request>" [--look <name>] --root <project-path>
node <cli> render --entry <scene.html> --out <image.jpg> [--width <px>] [--height <px>] --root <project-path>
node <cli> proof --root <project-path> [--entry <file>] [--url <http-url>] [--level <showcase|quiet>] [--out <sheet.jpg>]
node <cli> research visit --url <live-site> --root <project-path>
node <cli> research add --file <finding.json> --root <project-path>
node <cli> research status --root <project-path>
node <cli> effects list
node <cli> effects add --id <csv> --root <project-path>
node <cli> gate <start|status|check|off> --root <project-path>
node <cli> learn add --text "<lesson>" [--types <subject>]
node <cli> learn feedback --text "<the user's words>" [--root <project-path>]
node <cli> learn reference --url <link> --text "<what to borrow>" [--types <csv>]
node <cli> learn list
node <cli> update check --root <project-path>
node <cli> design slop --root <project-path>
node <cli> inspect --root <project-path>
node <cli> init --root <project-path> [--mode <direct|compact|phased>]
node <cli> state get --root <project-path>
node <cli> state update --root <project-path> --file <next-state.json>
node <cli> state resume --root <project-path>
node <cli> brief get --root <project-path>
node <cli> brief update --root <project-path> --file <next-brief.json>
node <cli> reference get --root <project-path>
node <cli> reference update --root <project-path> --file <next-refs.json>
node <cli> reference discover --industry <text> [--audience <text>] [--style <text>] [--aspects <csv>] [--limit <n>]
node <cli> reference analyze-video --file <video> [--out-dir <dir>] [--max-frames <n>] [--scene-threshold <f>]
node <cli> assets get --root <project-path>
node <cli> assets update --root <project-path> --file <next-assets.json>
node <cli> design search --query <text> [--root <path>] [--domains <csv>] [--limit <n>] [--budget <low|standard>] [--allow-paid]
node <cli> design recommend [--root <path>] [--query <text>] [--types <csv>] [--limit <n>] [--budget <low|standard>] [--allow-paid]
node <cli> design profile [--root <path>] [--query <text>] [--types <csv>]
node <cli> design audit --root <project-path> [--entry <file>] [--css <file>]
node <cli> design motion-plan --root <project-path> [--types <csv>] [--budget <low|standard>]
node <cli> design creative-plan --root <project-path> [--query <text>] [--types <csv>] [--budget <low|standard>] [--feedback <text>] [--framework <name>] [--compact]
node <cli> system get --root <project-path>
node <cli> system update --root <project-path> --file <next-system.json>
node <cli> system css --root <project-path> [--out <tokens.css>] [--force]
node <cli> components select --root <project-path> [--query <text>] [--category <cat>] [--limit <n>] [--budget <low|standard>] [--allow-paid]
node <cli> review code --root <project-path>
node <cli> seo check --root <project-path> [--entry <file>] [--site-url <url>]
node <cli> verify browser --root <project-path> [--entry <file>] [--out-dir <dir>] [--chrome <path>] [--skip-browser]
node <cli> verify lighthouse --root <project-path> [--entry <file>] [--out <path>] [--baseline <path>]
node <cli> reference compare --root <project-path> [--verify-report <path>]
node <cli> metrics summary --root <project-path>
```

Keep temporary JSON files for `update --file` outside `.designforge/` (e.g. a temp dir) and delete them after success. `design search` and `design recommend` invoke the optional local Python 3.10+ catalog bridge; `inspect`, `init`, `state`, `brief`, and `reference` work without Python.

