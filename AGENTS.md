# AGENTS.md

Instructions for AI coding agents (Claude Code, Codex, Cursor and others) working in this repo. Humans: start with [`README.md`](README.md).

## What this project is

The production workspace for a comedy video, **"Local AI vs Apo"**: running AI hardware in a storage unit while a friend makes money with cloud models. It's a static site plus a small JSON API, served by `server.mjs`, and deployed to Fly.io at <https://local-ai-versus-apo.fly.dev>. The pages cover script, storyboard, previs, render and review. The video itself is a HyperFrames composition in `public/video/`.

The source of truth for production rules is [`spec/MASTER_SPEC.md`](spec/MASTER_SPEC.md). The operating procedure is [`spec/skills/skool-intro-video/SKILL.md`](spec/skills/skool-intro-video/SKILL.md).

## Commands

```bash
npm start                         # serve on :8080 (PORT=8091 npm start to change)
npm run check                     # must pass before every commit (includes the templates drift check)
npm run templates:update          # capture the workspace into spec/templates after any change
npm run templates:test            # scaffold a throwaway video and validate it (after kit changes)
npm run new-video -- <dir> --title "…"   # create a new video workspace
curl -s localhost:8080/healthz    # {"ok":true,"version":"…"}
curl -s localhost:8080/api/prereq-status   # Docker + Kokoro readiness
bash tools/kokoro/start.sh        # Colima + Kokoro TTS on :8880
npm run build:video               # VO → line-art → audio mix
fly deploy -a local-ai-versus-apo # deploy (after every finished change)
```

## Architecture rules

- **Zero dependencies.** `server.mjs` uses only Node built-ins (`node:http`, `node:fs`, …). Don't add npm packages, frameworks or bundlers without asking.
- **One page = one file.** A new page is `public/<name>.html`. Register it in `CLEAN_PAGES` in `server.mjs` (for the `/<name>` route) and in `public/assets/nav.js` (for the menu). Copy the head, `<div id="nav">` and footer pattern from an existing page.
- **Version stamping.** Write `{{APP_VERSION}}` in HTML for the meta tag and `?v=` asset links. The server replaces it from `package.json`. Never hard-code a version.
- **Styling.** Use the classes in `public/assets/site.css` (`card`, `grid cols-3`, `btn`, `pill green|gold`, `stat`, `toolbar`) and the palette in MASTER_SPEC §2. No inline colour values that duplicate the palette.
- **APIs.** Add routes in the router in `server.mjs`, return through `send(res, status, json)`, validate and clamp all input (see `sanitizeScenes`). Persist only through `readStore` / `writeStore` under `DATA_DIR`.
- **Local-only services.** Docker, Kokoro (`:8880`), Ollama and mflux exist only on the developer's Mac. Checks against them must time out quickly and fail soft. They will fail on Fly.io, and that's expected.

## Keep the spec alive

Every feature the user asks for gets written back into [`spec/MASTER_SPEC.md`](spec/MASTER_SPEC.md) as a **reusable** pattern, following §11 (Spec iteration protocol), and logged in `spec/CHANGELOG.md`. Follow §10 (Definition of done) for every change. Reusable building blocks so far:

- `/api/prereq-status` + `/kokoro` stages for local service readiness and notifications (spec §8).
- **Templates (spec §15):** never hand-edit `spec/templates/workspace/` or `manifest.json`; change the live workspace and run `npm run templates:update`. Generic starter files live in `spec/templates/starter/`. New pages start from `spec/templates/starter/public/_blank.html`. If you add a name, place or other story-specific word, add it to `review` in `spec/templates/tokens.json`.
- Local ↔ Fly.io sync (`syncDoc`, `mergeVersions`, `/api/sync`, spec §13): never write versions straight into `data/scripts.json`. Go through the API so they sync. When testing, use `SYNC_URL=off` and a temp `DATA_DIR` so test versions don't reach the live site.
- `/api/workflow` + `public/assets/bell.js` for the stage tracker and reminders on every page (spec §12).
- `public/assets/save-status.js` for animated, verified saves and quiet autosave with one rolling version (spec §9). Use it on any page that POSTs data.

## Keep the workflow current

`/workflow` and the 🔔 bell tell the user where the video is and what to do next. Keep them true:

- When your change finishes or advances a stage task, update it: `curl -X POST localhost:8080/api/workflow -H 'content-type: application/json' -d '{"task":{"stage":"script","id":"consent","done":true}}'`. Use `{"current":"previs"}` to move stage and `{"note":"…"}` to say what's happening.
- New stages, tasks or live checks go in `spec/workflow.json`. Live checks go in `workflowChecks()` in `server.mjs` (spec §12). Never store progress in the spec file.
- After every change, work through `afterEveryChange` in `spec/workflow.json`: spec → CHANGELOG + version → **this file (AGENTS.md)** if rules or building blocks changed → workflow → commit, push, deploy.

## Content and honesty rules

- Every claim in the script traces to the author's draft or a source. Leave `[CONFIRM]` / `[PROOF]` tags in place rather than inventing facts, numbers or results.
- Apo is a real person. Don't write content that mocks him harder than the narrator, and never publish anything about him without his consent.
- Borrow the reference video's **structure** only, never its lines, numbers or personal stories. Reference material lives in `research/`, which is git-ignored and must stay out of commits.
- Video format: 1920×1080, 30 fps, animated subtitles of 8–12 words per beat (MASTER_SPEC §2).

## HyperFrames

Before editing anything in `public/video/`, read [`public/video/AGENTS.md`](public/video/AGENTS.md) and load the `/hyperframes` skill. Build scripts live in `tools/hyperframes/`. Renders go to `public/video/renders/`.

## Secrets and safety

- Secrets come from the environment only (`DEEPINFRA_API_KEY` and others). Never write them to files, logs, commits or page source.
- `.env*`, `data/`, `research/`, `.fly/` and `*.log` are git-ignored. Keep it that way.
- Paid APIs: run `previs.py --dry-run` first and respect the $2.00 cost cap.
- Don't destroy Fly volumes or force-push unless the user asks.

## Workflow

1. Read the relevant spec section and the page you're changing before editing.
2. Make the smallest change that does the job, matching the existing style.
3. Run `npm run check` and load the page in a browser (`open -a "Google Chrome" http://localhost:8080/<page>`). If you changed an API, curl it.
4. For user-visible changes, bump `version` in `package.json` (semver), add an entry at the top of `spec/CHANGELOG.md`, update `spec/MASTER_SPEC.md`, update this file if rules changed, and update the workflow state.
5. **Always finish with commit → push → deploy:** commit with a short imperative subject and a body that explains why, `git push origin main`, then `fly deploy -a local-ai-versus-apo` and confirm `https://local-ai-versus-apo.fly.dev/healthz` returns `ok`.

## Where things are

| Need | Look in |
|---|---|
| Routes, APIs, store | `server.mjs` |
| Menu and page groups | `public/assets/nav.js` |
| Seed scripts | `spec/skills/skool-intro-video/example/script-*.json` |
| Previs frames and prompts | `spec/skills/skool-intro-video/src/previs.py`, `public/previs/` |
| Voiceover | `tools/kokoro/`, `public/video/assets/audio/vo/` |
| Deployment | `Dockerfile`, `fly.toml` |
