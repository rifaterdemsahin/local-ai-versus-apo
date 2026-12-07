# 🧠 Local AI vs Apo: video workspace

A comedy video about running AI in a storage unit while my friend Apo makes money with cloud models and laughs at me. The structure is reverse engineered from a reference video that did well. The story, the claims and the jokes are ours.

This repo is the whole production workspace: script versions, storyboard, previs, voiceover, HyperFrames render and review pages. It is served by one zero-dependency Node server and deployed on Fly.io.

## 🔗 Links

| What | URL |
|---|---|
| 🌍 Live site (Fly.io) | <https://local-ai-versus-apo.fly.dev> |
| 🩺 Health check | <https://local-ai-versus-apo.fly.dev/healthz> |
| ✅ Prerequisites | <https://local-ai-versus-apo.fly.dev/prerequisites> |
| 🔄 Workflow (where we are now) | <https://local-ai-versus-apo.fly.dev/workflow> |
| 🔊 Kokoro guide & alerts | <https://local-ai-versus-apo.fly.dev/kokoro> (live checks work on localhost) |
| ✍️ Script workshop | <https://local-ai-versus-apo.fly.dev/script> |
| ▶️ Player | <https://local-ai-versus-apo.fly.dev/player> |
| 🛠️ Fly.io dashboard | <https://fly.io/apps/local-ai-versus-apo> |
| 📈 Fly.io monitoring | <https://fly.io/apps/local-ai-versus-apo/monitoring> |
| 🐙 GitHub | <https://github.com/rifaterdemsahin/local-ai-versus-apo> |
| 👥 Skool community | <https://www.skool.com/delivery-pilot-8938> |

## 🎭 The premise

- **Me, the hangar builder:** a MacBook Pro with 64 GB, then a Threadripper with a 12-GPU rig, then Mac minis on a switch running vLLM. All of it in a cold storage unit. Rule: learn now, prioritise later.
- **Apo, the rocket pilot:** sells on Amazon FBA and runs most of it with cloud models. Spend 20, then 100, then 200, and treat it as a business. Hates analogies.

## 🧭 Production stages

Tracked live on [`/workflow`](https://local-ai-versus-apo.fly.dev/workflow) and in the 🔔 bell on every page (stages defined in [`spec/workflow.json`](spec/workflow.json)).

1. **Script:** iterate on `/inspiration` and `/script` until it's funny and every `[CONFIRM]` / `[PROOF]` tag is resolved.
2. **Storyboard and gags:** shot list, running gags, B-roll in the storage unit.
3. **Previs:** Kokoro voice and line-art frames, for timing.
4. **Shoot:** face cam, real voice, Apo's reactions (with his consent), screen captures.
5. **Final cut and publish** on Skool.

## 🚀 Quick start

Requirements: Node 20+ and ffmpeg. For voiceover you also need Docker (Colima) and Kokoro TTS. See [`/prerequisites`](http://localhost:8080/prerequisites), which checks all of them live.

```bash
npm start                    # http://localhost:8080  (PORT=8091 npm start for another port)
npm run check                # syntax + seed JSON + templates up to date
curl -s localhost:8080/healthz
```

Voiceover and render:

```bash
bash tools/kokoro/start.sh   # Colima + Kokoro on :8880 (also needed by the "Send to Kokoro TTS" Chrome extension)
bash tools/kokoro/test.sh
npm run build:video          # captioned VO → line-art → audio mix
bash tools/kokoro/stop.sh
```

## 🗂️ Layout

```text
server.mjs            Zero-dependency HTTP server: static pages + JSON APIs
public/               Site pages (one HTML file per page) and assets
public/assets/nav.js  Shared navigation; add new pages here
public/video/         HyperFrames composition (index.html, scenes.json, renders/)
spec/                 Reusable spec kit: MASTER_SPEC.md, CHANGELOG.md, skills/
tools/kokoro/         Start/stop/test Kokoro, generate voiceovers
tools/hyperframes/    Build the composition, audio and frames
data/                 Local script store (git-ignored; /data volume on Fly.io)
research/             Reference material (git-ignored, local only)
```

## 🔌 API

| Endpoint | Method | Purpose |
|---|---|---|
| `/healthz` | GET | Liveness and app version |
| `/api/prereq-status` | GET | Docker, Kokoro container, API and voices readiness (local only) |
| `/api/sync?doc=` | POST | Merge versions from a local workspace into the shared Fly.io copy |
| `/api/workflow` | GET, POST | Current stage, tasks with live checks, next action, note (drives the 🔔 bell) |
| `/api/kokoro/speak` | POST | Kokoro TTS proxy for in-page test playback (local only) |
| `/api/scripts?doc=ours\|competitor` | GET, POST | Versioned script store (POST returns where it was stored; `autosave` + `replaceId` keep one rolling autosave version) |
| `/api/activity` | GET, POST | Activity log |
| `/api/current-page` | GET, POST | "📍 Here" workflow pointer |
| `/api/frame-feedback` | GET, POST | Per-frame review notes |
| `/api/shotlist` | GET, POST | Shot list |

## 🧩 Start a new video from the templates

```bash
npm run new-video -- ../my-next-video --title "My Next Video" --premise "What it's about."
```

This creates a ready-to-run workspace from the **latest** version of this workflow, validates it (the server boots and every page answers), and writes `TODO-new-video.md`. After improving this workspace, run `npm run templates:update` (`npm run check` fails while the templates are stale). See [`spec/templates/README.md`](spec/templates/README.md).

## 🔁 Local ↔ Fly.io sync

Fly.io holds the shared copy of the scripts. A local server pulls from it when scripts are read and pushes to it on every save, so localhost and the live site show the same latest version. Set `SYNC_URL=off` to work fully offline. See spec §13.

## ☁️ Deploy (Fly.io)

App `local-ai-versus-apo`, region `ams`, persistent volume `dp_data` mounted at `/data`.

```bash
fly volumes create dp_data --size 1 --region ams -a local-ai-versus-apo   # once
fly deploy -a local-ai-versus-apo
curl -s https://local-ai-versus-apo.fly.dev/healthz
fly logs -a local-ai-versus-apo
```

Docker and Kokoro checks show ❌ on Fly.io. That's expected: they only run on the local machine.

## ⚖️ Honesty rules

- Every claim traces to the initial draft or a source you can point to.
- Apo is a real person: get his OK before publishing, and let the jokes land on me more than on him.
- Borrow the reference's structure, never its lines, numbers or personal stories.

## 📚 More

- [`AGENTS.md`](AGENTS.md): instructions for AI coding agents working in this repo
- [`spec/MASTER_SPEC.md`](spec/MASTER_SPEC.md): architecture, pipeline, visual and QA rules
- [`spec/CHANGELOG.md`](spec/CHANGELOG.md): version history
- [`spec/README.md`](spec/README.md): how to reuse the kit for a new video

## License

MIT
