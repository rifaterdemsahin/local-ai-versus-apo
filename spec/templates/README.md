# 🧩 Video workspace templates

Start a new video in one command, with fewer errors, from **the latest version of this workflow**. The templates aren't a separate hand-maintained copy. They are **captured from the live workspace**, so every improvement you make here is carried into the next video.

```bash
npm run new-video -- ../my-next-video --title "My Next Video" --premise "One paragraph on what it's about."
# options: --app my-next-video  --skool URL  --owner github-user  --author "Name"  --region ams  --no-boot
```

This creates a ready-to-run repo, **validates it end to end**, and writes `TODO-new-video.md`.

## The iterate loop

1. Improve the workspace (pages, server, tools, workflow).
2. `npm run templates:update` captures it into `workspace/`, turning this video's identity into `{{TOKENS}}`.
3. `npm run check` **fails if the templates are stale**, so they never drift.
4. The next `new-video` starts from that version. The new repo carries the kit and its own `tokens.json`, so it can iterate the same way.

## What's here

| Path | What | Edit by hand? |
|---|---|---|
| `templates.mjs` | `update`, `check`, `new`, `test` | yes |
| `tokens.json` | Literal → token map (title, app name, brand, Skool URL, GitHub owner, author, region), the file list, and **review words** that flag story-specific lines | yes |
| `workspace/` | Tokenized capture of the workspace: server, pages, assets, tools, README, AGENTS.md, workflow | **no**: run `update` |
| `manifest.json` | Files captured, kit version, and every line that still tells this video's story | **no** |
| `starter/public/index.html` | Generic home page (title, premise, live stage list) used instead of this video's About page | yes |
| `starter/public/_blank.html` | **New page template** with the registration checklist and the save-status example. Copy it to `public/<name>.html` | yes |
| `starter/spec/workflow.json` | Generic stages and tasks for a new video (no names from this one) | yes |

## What `new` does

1. Fills every template with your values. `{{APP_VERSION}}` stays, because the server stamps it.
2. Copies `spec/` (the kit itself), then applies the `starter/` overrides.
3. Writes starter data: 5 placeholder scenes with `[CONFIRM]`/`[PROOF]` gaps (the workflow tracks them), a placeholder reference beat sheet, a previs manifest, `scenes.json`, a draft and transcripts.
4. Resets `package.json` to `0.1.0` and starts a fresh CHANGELOG.
5. Gives the new repo its own `tokens.json` and captures its own templates.
6. **Validates:**
   - no unfilled tokens;
   - every `.js`/`.mjs` passes `node --check`, and every `.json` parses;
   - every `CLEAN_PAGES` entry has a file, and every nav link has a page;
   - **boots the server** on a free port with temp data and `SYNC_URL=off`, then checks that every page, `/player` and every core API answers 200.
7. Writes `TODO-new-video.md`: make it yours → rewrite the flagged lines (file, line and word) → ship (git, GitHub, Fly app, volume, deploy).

`npm run templates:test` does all of this in a temp directory and deletes it. Run it after changing the kit.
