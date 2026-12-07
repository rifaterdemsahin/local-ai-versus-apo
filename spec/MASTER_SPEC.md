# 📐 MASTER_SPEC: Reusable Video Production & HyperFrames Kit

> **How to use this file:** This is the comprehensive, reusable master specification for producing **Delivery Pilot** videos (Skool intros, explainers, and community walkthroughs). Everything in `spec/` is designed to be copied into any new video repository.
> Setup & prerequisites: [`/prerequisites`](/prerequisites) · Workflow UML: [`/workflow`](/workflow) · Skill kit: [`spec/README.md`](/spec/README.md)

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
├── server.mjs                        # Zero-dependency Node HTTP server (static site + /api/scripts + /api/activity + /healthz)
├── package.json                      # App version (stamped into HTML & /healthz) + `npm run check`
├── Dockerfile & fly.toml             # Fly.io container deployment + persistent /data volume
├── spec/                             # ♻️ REUSABLE KIT (copy this folder to start a new video)
│   ├── README.md                     # Quick-start guide for reusing spec/ on a new video
│   ├── MASTER_SPEC.md                # This master specification
│   ├── CHANGELOG.md                  # Versioned release log
│   ├── reference/MASTER_SPEC_v2.md   # Legacy chart-paper spec reference
│   ├── reviews/                      # Editorial & script reviews
│   └── skills/skool-intro-video/     # SKILL.md, SETUP.md, example/ (script-ours.json, script-competitor.json), prompts/, src/previs.py
├── tools/
│   ├── kokoro/                       # start.sh, stop.sh, test.sh, env.sh (Samsung drive), generate-previs.mjs
│   └── hyperframes/                  # build-composition.mjs (compiles manifest + Kokoro MP3s -> HyperFrames index.html)
├── public/
│   ├── assets/                       # site.css, nav.js (4-group menu), script.js, presenter-1.png
│   ├── previs/                       # manifest.json, generated/ (Flux PNGs), footage/ (JPGs), audio/ (Kokoro MP3s)
│   ├── video/                        # HyperFrames project: index.html, player.html (/player), scenes.json, assets/, renders/
│   └── *.html                        # Workspace pages (see §5)
└── data/                             # Runtime script versions (scripts.json; Fly volume dp_data in production)
```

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

1. **✍️ Plan & Script**: `🏠 About` (`/`) · `🎯 OKRs` (`/okr`) · `✍️ Script` (`/script`) · `🎞️ Screenplay` (`/script?view=play`) · `🆚 Competitor` (`/competitor`)
2. **🎬 Previs & B-roll**: `🎞️ Storyboard` (`/storyboard`) · `🖼️ Format` (`/format`) · `🎞️ B-roll` (`/broll`) · `🎬 Previs` (`/previs`)
3. **▶️ Video & Review**: `▶️ Player` (`/player`) · `📝 Review` (`/review`) · `🎭 Critic & EDL` (`/critic`) · `🤖 AI Studio` (`/ai-studio-feedback`) · `🎬 Videos` (`/videos`)
4. **📐 Spec & Ops**: `🩺 Sanity` (`/sanity`) · `💸 Cost` (`/cost`) · `🔄 Workflow` (`/workflow`) · `📐 Master spec` (`/spec`) · `✅ Prerequisites` (`/prerequisites`) · `🧰 Tools` (`/tools`) · `🧩 Skills` (`/skills`) · `🐙 GitHub Repo ↗`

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
7. Inspect on `/player`, `/review`, and `/sanity`, then `git push` and `fly deploy`.

---

## 8. Links

- **Live Workspace:** https://skool-intro-video.fly.dev
- **GitHub Repository:** https://github.com/rifaterdemsahin/skool-intro-video
- **Skool Community:** https://www.skool.com/delivery-pilot-8938
- **Gateway:** https://gateway.deliverypilot.net
