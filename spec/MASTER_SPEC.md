# 📐 MASTER_SPEC: Reusable Video Production & HyperFrames Kit

> **How to use this file:** This is the comprehensive, reusable master specification for producing **Delivery Pilot** videos (Skool intros, explainers, and community walkthroughs). Everything in `spec/` is designed to be copied into any new video repository.
> **Living spec:** every new feature added to a workspace is written back here as a reusable pattern (see §11), so the next video starts with it.
> Setup & prerequisites: [`/prerequisites`](/prerequisites) · Kokoro guide & alerts: [`/kokoro`](/kokoro) · Workflow tracker & UML: [`/workflow`](/workflow) · Skill kit: [`spec/README.md`](/spec/README.md) · Agent rules: `AGENTS.md`
> **Spec version:** matches app `v1.5.0` (see the feature index in §0 and `spec/CHANGELOG.md`).

---

## 0. Feature Index (what exists, where it's specified)

| Feature | Spec | Main files | Since |
|---|---|---|---|
| Live Docker / Kokoro checks on `/prerequisites` | §8 | `server.mjs` (`prereqStatus`), `public/prerequisites.html` | v1.0 |
| Kokoro guide, stages, notifications, try-it TTS | §8 | `public/kokoro.html`, `/api/kokoro/speak` | v1.1 |
| Animated, read-back-verified saves | §9 | `public/assets/save-status.js` | v1.1 |
| Autosave with one rolling version | §9 | `save-status.js` (`quiet`), `POST /api/scripts` (`autosave`, `replaceId`) | v1.2 |
| Workflow tracker, 🔔 bell, desktop reminders | §12 | `spec/workflow.json`, `/api/workflow`, `public/assets/bell.js`, `public/workflow.html` | v1.3 |
| Local ↔ Fly.io sync of script versions | §13 | `server.mjs` (`syncDoc`, `mergeVersions`, `/api/sync`) | v1.4 |
| README, AGENTS.md, definition of done, spec protocol | §10, §11 | `README.md`, `AGENTS.md` | v1.1 |
| Templates: capture the workspace, `new-video` with validation | §15 | `spec/templates/` (`templates.mjs`, `tokens.json`, `starter/`, `workspace/`) | v1.5 |

---

## 1. Purpose & Core Philosophy

Produce high-trust, **1920×1080 (30 fps)** landscape videos combining:
- **Zero-cost Phase 1 iteration** using local **Kokoro TTS** (Docker `:8880`) and local **Apple Silicon Flux** (`mflux` / `flux2-klein-4b`) + **HyperFrames** (`HTML + CSS + GSAP` -> MP4).
- **Clear, anti-hype messaging**: honest claims traced to source copy, no fabricated results or get-rich-quick promises.
- **Two-path / audience clarity** (e.g., **Path A** for builders & business owners; **Path B** for Forward Deployed Engineers & enterprise contractors).
- **Phase 2 final polish**: replacing previs mood boards with real face-cam **A-roll**, real screen recordings, and real community **B-roll**.

---

## 2. Design System & Video Format

| Property | Standard |
|---|---|
| **Resolution & FPS** | `1920×1080` (16:9 landscape), `30 fps`, H.264 + AAC |
| **Color Palette** | Background `#0b1020` (deep navy) · Panels `#101a33` · Brand `#f59e0b` (amber) · Accent `#38bdf8` (cyan) · OK `#34d399` (emerald) |
| **Render Engine** | [HyperFrames](https://hyperframes.heygen.com): HTML + CSS + GSAP on a paused, seekable timeline → MP4 |
| **Subtitles** | **Animated, timed subtitles** (8–12 words per beat) in the bottom safe zone — never a static bottom text box |
| **Lower-Thirds** | Animated concept & identity bars (e.g., Presenter Name + LinkedIn, `DELIVERY PILOT`, `IKIGAI`, `FORWARD DEPLOYED ENGINEER`) |
| **Motion Graphics** | Scene-matched SVG/HTML overlays (J-curve, `Build → Fix → Adapt`, `UNKNOWN → KNOWN`, Ikigai Venn, HUD, Skool/Gateway cards) |

---

## 3. Repository & Workspace Architecture

Every video workspace follows this layout so `spec/` and `tools/` are 100% portable:

```text
<video-repo>/
├── server.mjs                        # Zero-dependency Node HTTP server: static pages + JSON APIs (§3.1), sync (§13)
├── README.md                         # Human entry point: links (incl. Fly.io), quick start, API, deploy
├── AGENTS.md                         # Rules for AI coding agents (architecture, honesty, workflow, done)
├── package.json                      # App version (stamped into HTML & /healthz) + `npm run check`
├── Dockerfile & fly.toml             # Fly.io container deployment + persistent /data volume
├── spec/                             # ♻️ REUSABLE KIT (copy this folder to start a new video)
│   ├── README.md                     # Quick-start guide for reusing spec/ on a new video
│   ├── MASTER_SPEC.md                # This master specification
│   ├── CHANGELOG.md                  # Versioned release log
│   ├── workflow.json                 # Production stages, tasks, live checks, after-every-change list (§12)
│   ├── templates/                    # §15: templates.mjs (update/check/new/test), tokens.json, starter/ (index, _blank page, workflow), workspace/ (generated), manifest.json
│   ├── reference/MASTER_SPEC_v2.md   # Legacy chart-paper spec reference
│   ├── reviews/                      # Editorial & script reviews
│   └── skills/skool-intro-video/     # SKILL.md, SETUP.md, example/ (script-ours.json, script-competitor.json), prompts/, src/previs.py
├── tools/
│   ├── kokoro/                       # start.sh, stop.sh, test.sh, env.sh (Samsung drive), generate-previs.mjs, generate-captioned.mjs
│   └── hyperframes/                  # build-composition.mjs (compiles manifest + Kokoro MP3s -> HyperFrames index.html)
├── public/
│   ├── assets/                       # site.css, nav.js (4-group menu), save-status.js (animated save + verify), bell.js (🔔 workflow reminders), critic.js, presenter-1.png
│   ├── previs/                       # manifest.json, generated/ (Flux PNGs), footage/ (JPGs), audio/ (Kokoro MP3s)
│   ├── video/                        # HyperFrames project: index.html, player.html (/player), scenes.json, assets/, renders/
│   └── *.html                        # Workspace pages (see §5)
└── data/                             # Runtime store scripts.json: script versions, activity, currentPage, workflow progress (Fly volume dp_data in production; git-ignored)
```

### 3.1 API reference

| Endpoint | Method | Purpose | Spec |
|---|---|---|---|
| `/healthz` | GET | `{ ok, version }` | – |
| `/api/scripts?doc=ours\|competitor` | GET | Versions; on a local server, pulls from Fly first (`sync` in response) | §13 |
| `/api/scripts?doc=` | POST | `{ scenes, notes?, label?, autosave?, replaceId? }` → version + `storage` + `total` + `sync` | §9, §13 |
| `/api/sync?doc=` | POST | `{ versions[] }`: merge into the shared copy | §13 |
| `/api/workflow` | GET, POST | Stage tracker state + live checks / `{ current? \| task? \| note? }` | §12 |
| `/api/prereq-status` | GET | Docker, Kokoro container, API and voices | §8 |
| `/api/kokoro/speak` | POST | `{ text, voice, speed }` → `audio/mpeg` | §8 |
| `/api/activity` | GET, POST | Activity feed (saves, syncs, workflow changes) | §12 |
| `/api/current-page` | GET, POST | The 📌 marked page shown in the nav pill | §5 |
| `/api/frame-feedback`, `/api/shotlist` | GET, POST | Per-frame notes, shot list | §6 |

### 3.2 Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `8080` | HTTP port (local runs often use `8091`) |
| `DATA_DIR` | `./data` (`/data` on Fly) | Where `scripts.json` lives. Use a temp dir for tests |
| `SYNC_URL` | `https://<app>.fly.dev` (off on Fly) | Shared copy for §13 sync. `off` disables it |
| `KOKORO_BASE` | `http://localhost:8880` | Kokoro API for checks and speak proxy |
| `KOKORO_CONTAINER` | auto (name or image contains `kokoro`) | Force a container name for the check |
| `DEEPINFRA_API_KEY` | – | Previs frames via `previs.py`. Environment only, never written to disk |
| `FLY_APP_NAME`, `FLY_REGION` | set by Fly | Detect production: storage label, sync off |

---

## 4. Two-Phase Production Pipeline

| # | Stage | Tools | Output | Cost |
|---|---|---|---|---|
| 1 | **Strategy & Script** | `/okr`, `/competitor`, `/script`, `/script?view=play` | Versioned `script-ours.json` | `$0` |
| 2 | **Previs Manifest** | `python3 spec/skills/skool-intro-video/src/previs.py --manifest-only` | `public/previs/manifest.json` | `$0` |
| 3 | **Visuals (Phase 1)** | Local `mflux-generate-flux2` (`flux2-klein-4b`) or DeepInfra `FLUX-1-schnell` + existing `footage/` | `public/previs/generated/*.png` | `$0` local (~`$0.01`/img API) |
| 4 | **Voiceover (Phase 1)** | Kokoro TTS in Docker (`:8880`, voice `bm_daniel`) via `node tools/kokoro/generate-previs.mjs` | `public/previs/audio/S1..S11.mp3` | `$0` |
| 5 | **Compose & Check** | `node tools/hyperframes/build-composition.mjs` + `hyperframes check --json` | `public/video/index.html` + `scenes.json` (0 errors) | `$0` |
| 6 | **Render** | `hyperframes render --quality draft -o renders/skool-intro-v2.mp4` | `public/video/renders/skool-intro-v2.mp4` (`1920×1080`, 30fps) | `$0` |
| 7 | **Review, Critic & Sanity** | `/previs` (Kokoro autoplay), `/player`, `/review` (timecoded + red gap flags), `/critic` (EDL + page readiness slideshow), `/sanity`, `/cost` | Actionable EDL, gap tracking & QA pass | `$0` |
| 8 | **Phase 2 Polish & Ship** | Own face-cam A-roll + screen captures (`S5`, `S6`, `S9`) → delivery render → `fly deploy` + Skool upload | Final MP4 + live site | Fly ~$0/mo |

---

## 5. Workspace Pages & Grouped Navigation

The top menu (`public/assets/nav.js`) is organized into **4 logical groups**:

1. **✍️ Plan & Script**: `🏠 About` (`/`) · `🎯 OKRs` (`/okr`) · `💡 Script inspiration` (`/inspiration`, side-by-side editor with autosave + sync) · `✍️ Script` (`/script`) · `🎞️ Screenplay` (`/script?view=play`) · `🎨 Design` (`/design`) · `🎥 Shotlist` (`/shotlist`) · `🆚 Competitor` (`/competitor`)
2. **🎬 Previs & B-roll**: `🎞️ Storyboard` (`/storyboard`) · `🖼️ Format` (`/format`) · `🎞️ B-roll` (`/broll`) · `🎬 Previs` (`/previs`) · `🧑‍🎤 Avatar` (`/avatar`)
3. **▶️ Video & Review**: `▶️ Player` (`/player`) · `📝 Review` (`/review`) · `🎭 Critic & EDL` (`/critic`) · `🖼️ Frames` (`/frames`) · `💡 Recommendations` (`/recommendations`) · `🤖 AI Studio` (`/ai-studio-feedback`) · `🎬 Videos` (`/videos`)
4. **📐 Spec & Ops**: `🩺 Sanity` (`/sanity`) · `💸 Cost` (`/cost`) · `🔄 Workflow` (`/workflow`) · `📐 Master spec` (`/spec`) · `✅ Prerequisites` (`/prerequisites`) · `🔊 Kokoro guide & alerts` (`/kokoro`, sub-page of Prerequisites) · `🧰 Tools` (`/tools`) · `🧩 Skills` (`/skills`) · `🐙 GitHub Repo ↗`

The nav bar also carries, on every page: the **Script vN / App vX** pills, **📍 Here** (the marked page, `/api/current-page`), **📌 Mark current**, the **🔔 workflow bell** (§12) and the **Critic slide strip** (§6). To add a page: create `public/<name>.html`, then register it in `CLEAN_PAGES`, `nav.js` and `critic.js` (§10).

---

## 6. Script, Visual & QA Rules

- **Honesty & Claims:** Every claim maps to the About copy or verifiable experience. Never invent member results, guarantees, or fake pricing.
- **Expected A-Roll vs B-Roll & Red Gaps (`/review` & `/critic`):** Every scene tracks its expected **Voiceover**, **A-Roll (face-cam framing)**, and **B-Roll/screen capture**, flagging missing recordings or captures visually in **red**.
- **Critic & Page Readiness Slideshow (`/critic` + `public/assets/critic.js`):**
  - `/critic` provides a 3-stage Edit Decision List (**Pre-Production**, **Production**, **Post-Production**), a scene-by-scene EDL table, and an interactive **Page Readiness Slideshow** + 20-page scoreboard.
  - `public/assets/critic.js` injects a live **Critic Slide Strip** (score `/100`, readiness status, red gaps, and `◀ Prev / Next ▶` slideshow controls) onto every individual page.
- **Pre-Render Gate (`hyperframes check --json`):** Must pass with **0 errors** across `lint`, `runtime`, `layout`, `motion`, `contrast`, `craft`, and `audio` before rendering.
- **Sanity Gate (`/sanity`):** Verifies 100% of scenes have `200 OK` images, `200 OK` Kokoro MP3s, and balanced WPM pacing (`~140–160 wpm`).

---

## 7. Reusing `spec/` for a New Video (Quick Checklist)

1. Copy `spec/`, `tools/`, `server.mjs`, and `public/` into your new video repo (or fork `skool-intro-video`).
2. Update `spec/skills/skool-intro-video/example/script-ours.json` with your new scenes.
3. Update `PROMPTS` and `FEELING` in `spec/skills/skool-intro-video/src/previs.py` and run `--manifest-only`.
4. Generate missing stills with `mflux-generate-flux2 --model flux2-klein-4b --quantize 4` (or DeepInfra).
5. Start Kokoro (`bash tools/kokoro/start.sh`) and run `node tools/kokoro/generate-previs.mjs`.
6. Run `node tools/hyperframes/build-composition.mjs`, check with `hyperframes check --json`, and render with `hyperframes render`.
7. Edit `spec/workflow.json` for the new video's stages and tasks (§12), and set `SYNC_URL` / `fly.toml` `app` to the new Fly app (§13).

> **Faster and safer:** steps 1–7 are automated by `npm run new-video -- <dir> --title "…"` (§15). It fills every token, writes starter data, sets the Fly app and sync target, validates by booting the server, and writes a TODO list of the lines to rewrite.
8. Inspect on `/player`, `/review`, and `/sanity`.
9. Finish every change with **commit → push → `fly deploy` → check `/healthz`**, and write the new feature back into this spec (§11).

---

## 8. Local Services & Readiness Checks (reusable pattern)

Local-only services (Docker, the Kokoro container, Ollama, mflux) are checked **by the server**, never directly from the browser, which avoids CORS and keeps one source of truth.

- **`GET /api/prereq-status`** returns `{ docker, container, kokoro, voices, checkedAt }`, each with `{ ok, detail }`.
  - `docker`: `docker info` (Docker Desktop or Colima, whichever context is active).
  - `container`: the first container whose **name or image** contains `kokoro`, preferring a running one. Override with `KOKORO_CONTAINER`.
  - `kokoro`: `GET $KOKORO_BASE/health` (default `http://localhost:8880`). `voices`: `GET /v1/audio/voices`.
  - Every check has a timeout of 3–4 s and **fails soft**. On Fly.io they show ❌ by design.
- **`POST /api/kokoro/speak`** `{ text ≤1000 chars, voice, speed 0.5–2 }` proxies to Kokoro and returns `audio/mpeg`. It's for in-page test playback.
- **`/prerequisites`** shows a ✅ / ❌ card per check on page load.
- **`/kokoro`** (sub-page of Prerequisites) covers how to use Kokoro, including the Chrome right-click **“Send to Kokoro TTS”** extension:
  - **Readiness stages** in dependency order (server → Docker → container → API → voices). The first failing stage becomes **“👉 What to do next”**, with its fix command and a copy button.
  - **Auto-check** every 15 s / 30 s / 1 min / 5 min, or off.
  - **Notifications:** browser `Notification` API (needs a click to grant) plus an in-page alert log that always works. Alerts fire when a stage **goes down or comes back**, plus a **reminder** of the next step every 5/10/30 min while not ready. Preferences and log are kept in `localStorage`.
  - **Voiceover workflow** checklist (start → test → speak → use extension → fix lines → generate previs VO → captioned VO → `/sanity` → stop). Once Kokoro is ready, the next unticked step becomes the “what to do next” reminder.
  - **Try it:** a text box, a voice picker filled from `/v1/audio/voices`, speed, and playback.
- **To reuse for another service:** add a check to `/api/prereq-status`, add a stage `{ key, name, fix, cmd }` to `STAGES` in `kokoro.html` (or a copy of it), and add a card on `/prerequisites`.

---

## 9. Save Confidence UX & Autosave (reusable pattern)

Any page that saves data uses **`public/assets/save-status.js`** so the user can **see** the save land:

- `SaveStatus.run({ save, verify })` shows an animated panel: **📤 Sending → 🖥️ Server accepted → 💾 Written to storage → 🔍 Read back and verified → ☁️ Synced to the shared copy → ✅ Saved**. The ☁️ step reads the response's `sync` (§13) through `SaveStatus.syncText()`: *Synced to &lt;host&gt;*, *This is the shared copy (Fly.io)*, or a red *Not synced… retried on next load*. It has a progress bar, a check-mark pop, and a red ❌ with “your edits are still on this page” on failure.
- The **verify** step re-reads the store (`GET`) and confirms that this version id and its text are present. The green state only means the data really persisted.
- The POST response includes **`storage`** `{ where, host, bytes }` and **`total`** versions. The panel shows the real destination: `this Mac · data/scripts.json` locally, or `Fly.io volume /data · ams` in production. **Never label it with a provider that isn't used.**
- `SaveStatus.pill(el)` gives a persistent state pill (**● Unsaved changes** / **✅ Saved v7 · 10:21 · ☁️ in sync** or **· ⚠️ local only** / **❌ Not saved**) and a `beforeunload` warning while there are unsaved changes.
- **⌘S / Ctrl+S** saves. The save button is disabled while a save is in flight.
- **Autosave** (toggle **⚡ Autosave**, on by default, remembered in `localStorage`):
  - Saves **3 s after typing stops** through `SaveStatus.quiet({ save, verify })`. There's no panel; the pill animates **⟳ Autosaving…** → **✅ Autosaved v8 (autosave) · 10:21 · verified · ☁️ Synced to …**, with the same read-back check.
  - **One rolling version, not clutter:** POST `{ autosave: true, replaceId }`. If `replaceId` is the latest version and it is an autosave, the server updates it in place. Otherwise it appends `vN (autosave)`. Repeated autosaves don't fill the activity log.
  - **Manual save promotes it:** 💾 / ⌘S sends `replaceId` without `autosave`, so the rolling autosave becomes the named version `vN`. The next edit starts a new rolling autosave.
  - On failure the pill shows **⚠️ Autosave failed · retrying in 10 s**. When the tab is hidden or closed, pending edits are flushed with `fetch(..., { keepalive: true })`.
  - On load, if the latest version is an autosave, the page keeps rolling that same version.
- In use on: `/inspiration`. To add it elsewhere, include the script, wrap the existing POST in `SaveStatus.run` (manual) and `SaveStatus.quiet` (autosave), and send `autosave` / `replaceId` to an endpoint that implements the rolling rule above.

---

## 10. Definition of Done for Every Change

1. `npm run check` passes and the page has been loaded in Chrome (`open -a "Google Chrome" http://localhost:<port>/<page>`).
2. New pages are registered in `CLEAN_PAGES` (`server.mjs`), `nav.js` and `critic.js`, and linked from their parent page.
3. `package.json` version bumped (semver), with an entry at the top of `spec/CHANGELOG.md`.
4. **This spec updated and reconciled** with the code: the pattern section, §0 feature index, §3.1 API, §3.2 env vars and §5 nav (§11). **AGENTS.md** is updated if rules, building blocks or the workflow changed.
5. **Templates captured:** `npm run templates:update`. `npm run check` fails while they're stale. Run `npm run templates:test` when the kit itself changed (§15).
6. **Workflow updated** on `/workflow` (current stage, ticked tasks, note) so the 🔔 bell reminds of the right next step.
7. `git commit` → `git push origin main` → `fly deploy` → `curl https://<app>.fly.dev/healthz`.

---

## 11. Spec Iteration Protocol

This file is iterated, not frozen. When the user asks for a new feature:

- Describe it **generically** (what problem, which files, which API, how to reuse), not as a one-off for this video. Project-specific values (app name, ports, voices) go in a table or env var.
- Put it in the matching section, or add a numbered section before **Links**. Keep sections short: rules, endpoints, files, and a “to reuse” line.
- Update §3 (layout), §5 (navigation) and §10 (done) when files, pages or steps change.
- Run `npm run templates:update` so the change reaches the next video (§15).
- Log the change in `spec/CHANGELOG.md` under the new version, and mention the spec section touched. Add or update its row in the **§0 Feature index**, and bump the *Spec version* line at the top.
- **Reconcile, don't just append:** before closing a change, re-read every section the change touches and check it against the code. That includes fixes made after the first write-up, such as edge cases found in testing. Update endpoints (§3.1), env vars (§3.2), layout (§3) and navigation (§5) so the spec never describes an older behaviour.

---

## 12. Workflow Tracker, Bell & Reminders (reusable pattern)

Keeps you oriented: **where the video is, what to do next, and which direction to take**, on every page.

- **Stages live in `spec/workflow.json`** (reusable). Each stage has `id, name, emoji, page, goal, doneWhen, direction[]` and `tasks[]` (`id, t, page?, cmd?, check?`). The file also has `afterEveryChange[]`, the housekeeping list (spec, CHANGELOG, **AGENTS.md**, workflow, commit → push → deploy). Default stages for this video: Script → Storyboard & gags → Previs render → Shoot → Final cut & publish.
- **Progress lives in the store** (`data/scripts.json` → `workflow { current, done{"stage.task":bool}, note, updatedAt }`), never in the spec file.
- **`GET /api/workflow`** merges seed and progress, runs the live checks, and returns `{ stages[status: done|now|todo, progress, tasks[done, auto, detail]], current, next, note, afterEveryChange }`. **`POST /api/workflow`** `{ current? | task:{stage,id,done}? | note? }` updates it and logs to `/api/activity`. Auto-checked tasks can't be ticked by hand.
- **Live checks** (`check` names): `script-gaps` (count of `[CONFIRM]`/`[PROOF]` in the latest script), `script-named` (the latest version isn't an autosave), `kokoro` (health on :8880), `vo-audio` (scene MP3s vs scene count), `render` (an MP4 in `public/video/renders`). To add one, add a branch in `workflowChecks()` in `server.mjs` and reference it from a task.
- **`/workflow` → 📍 Where we are now:**
  - An animated **stepper** (✓ done / pulsing 📍 now / todo; click a stage to make it current).
  - The current stage card: goal, progress bar, tasks (🔄 live or a checkbox), *done when*, and ◀ / *Stage done →* buttons.
  - **👉 Do next** (the first open task, with its command and page), **🧭 Direction** tips, and **📝 What's happening now** (an autosaved note).
  - **🔔 Reminders**, the **✅ After every change** list, and **🕒 Recent activity**.
- **🔔 Bell (`public/assets/bell.js`, loaded by `nav.js` on every page):**
  - **Badge:** the number of open tasks in the current stage. It turns red when a live check fails.
  - **Panel:** where we are, do next, failing checks, note, and after every change.
  - **Toast** once per browser session.
  - **Desktop reminders** every 15/30/60 min, opt-in, sent once across all tabs (`localStorage`). Clicking one opens the task's page.
  - Refreshes every 60 s and fires a `workflow:update` event that pages can listen to.
- **To reuse:** edit `spec/workflow.json` for the new video's stages, keep the check names that apply, and add new checks in `workflowChecks()`.

---

## 13. Local ↔ Fly.io Sync (reusable pattern)

Localhost and the live site must show **the same latest version**. Fly.io holds the **shared copy**. Fly can't reach your Mac, so the **local server does all syncing**:

- **Pull on read:** `GET /api/scripts` on a local server fetches `${SYNC_URL}/api/scripts`, merges, writes locally, and pushes back anything Fly is missing. Throttled to once every 5 s per doc, with a 4 s timeout. The response includes `sync { ok, mode: synced|cached|offline|off, remote }`.
- **Push on save:** `POST /api/scripts` (manual or autosave) saves locally, then force-syncs, so Fly has the version right away. The response includes `sync`.
- **`POST /api/sync?doc=`** `{ versions[] }` (on the shared copy) sanitizes each version (`cleanVersion`), merges, and logs `synced` to activity.
- **Merge rule (`mergeVersions`):** union by `id`; the same id keeps the newest `updatedAt || createdAt`, which covers rolling autosaves and promotions; sorted by `createdAt`, then `id`. `(seed)` versions with identical content collapse to the earliest. Content is compared **after `sanitizeScenes`**, because a raw seed keeps the seed file's key order while synced copies are normalised. The rule is deterministic, so both sides converge.
- **When to push:** the local server sends the merged list to Fly whenever it differs from Fly's **raw** list (missing, older *or duplicate* versions), not just Fly's de-duplicated view. Otherwise Fly could keep a duplicate seed forever.
- **Offline:** saves stay local, the panel shows **⚠️ Not synced… retried on next load**, and the next read pushes them.
- **UI:** the save panel has a **☁️ Synced to local-ai-versus-apo.fly.dev** step (§9). The pill shows **☁️ in sync** or **⚠️ local only**. On load it shows the sync state. While the page is open it checks every 30 s and offers **🔄 Newer version vN available · click to load** (never overwriting unsaved edits).
- **Config:** `SYNC_URL` (default `https://<app>.fly.dev`; `off` disables it). Sync is automatically off on Fly (`FLY_APP_NAME`). Scope: script docs (`ours`, `competitor`). Workflow state is not synced yet.
- **Testing:** never test against the real shared copy. Run a fake remote and local pair with temp data: `PORT=8301 SYNC_URL=off DATA_DIR=/tmp/r node server.mjs` and `PORT=8302 SYNC_URL=http://localhost:8301 DATA_DIR=/tmp/l node server.mjs`.
- **Security note:** the APIs are open (no auth), as before. Anyone with the URL can write. Add a token before sharing the URL widely.
- **To reuse:** set `SYNC_URL` to the new app's Fly URL, and keep `/api/sync` and the merge rule.

---

## 15. Templates & New Video Scaffolding (reusable pattern)

Start every new video from **the latest iteration of this workflow**, in one command, with validation. Details: `spec/templates/README.md`.

- **Capture, don't fork:** `npm run templates:update` copies the workspace files listed in `tokens.json` (`include`) into `spec/templates/workspace/`. It replaces this video's identity with tokens: `{{VIDEO_TITLE}}`, `{{APP_NAME}}`, `{{BRAND}}`, `{{SKOOL_URL}}`, `{{GITHUB_OWNER}}`, `{{AUTHOR}}`, `{{REGION}}`. `{{APP_VERSION}}` is left alone because the server stamps it. `workspace/` is never hand-edited.
- **Drift guard:** `npm run check` runs `templates.mjs check` and fails while `workspace/` differs from what `update` would produce.
- **Story leftovers:** `tokens.json` `review` regexes (names, places and hardware from this video) flag lines that still tell this video's story. They're listed in `manifest.json`, and a new repo gets them as a file / line / word TODO list.
- **Starter overrides** (`spec/templates/starter/`, hand-written): a generic `public/index.html` (title, `{{PREMISE}}`, live stage list), a generic `spec/workflow.json` (no names), and `public/_blank.html`, the **new page template**. Its header has the §10 registration checklist and it includes a working `SaveStatus` example. Files starting with `_` are never copied into `public/`.
- **`npm run new-video -- <dir> --title "…" [--premise --app --skool --owner --author --region --no-boot]`:**
  1. Fills the templates and copies `spec/` (the kit travels with the video).
  2. Applies the starter overrides.
  3. Writes starter data: 5 scenes with `[CONFIRM]`/`[PROOF]` gaps, a reference beat sheet, a previs manifest, `scenes.json`, a draft and transcripts.
  4. Resets the version to `0.1.0` with a fresh CHANGELOG.
  5. Writes the repo's **own `tokens.json`** and captures its own templates, so it can iterate too.
  6. **Validates:** no unfilled tokens; JS passes `node --check`; JSON parses; `CLEAN_PAGES` ↔ files; nav links ↔ pages, including special routes such as `/player`; then it boots the server with temp data and `SYNC_URL=off` and requires 200 from every page and core API.
  7. Writes `TODO-new-video.md` with ship commands (git, `gh repo create`, `fly apps create`, `fly volumes create`, `fly deploy`).
- **Safety:** it refuses a non-empty target directory. A new repo's `SYNC_URL` points to **its own** `https://<app>.fly.dev`, never to this workspace.
- **`npm run templates:test`** runs `new` in a temp directory, validates, and deletes it. Run it after changing `templates.mjs`, the starter files or `tokens.json`.
- **To reuse:** nothing to adapt. A new repo already has the kit, its own token map and its own captured templates.

---

## 16. Links

- **This workspace (Local AI vs Apo):** https://local-ai-versus-apo.fly.dev · https://github.com/rifaterdemsahin/local-ai-versus-apo
- **Original kit workspace:** https://skool-intro-video.fly.dev
- **GitHub Repository:** https://github.com/rifaterdemsahin/skool-intro-video
- **Skool Community:** https://www.skool.com/delivery-pilot-8938
- **Gateway:** https://gateway.deliverypilot.net
