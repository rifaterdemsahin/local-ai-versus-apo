# `spec/` — Reusable Video Production Spec & Skill Kit

Copy this `spec/` folder into any new video repository to reuse the complete Delivery Pilot video workflow (script workshop, storyboard, previs, Kokoro TTS, local `mflux` / DeepInfra image generation, HyperFrames rendering, and Fly.io deployment).

## Contents

- [`MASTER_SPEC.md`](MASTER_SPEC.md) — Architecture, pipeline, script rules, visual rules, QA gate, and HyperFrames player spec.
- [`CHANGELOG.md`](CHANGELOG.md) — Version history for the workspace.
- [`skills/skool-intro-video/SKILL.md`](skills/skool-intro-video/SKILL.md) — Step-by-step operating procedure for producing a video.
- [`skills/skool-intro-video/SETUP.md`](skills/skool-intro-video/SETUP.md) — Local macOS & Fly.io setup.
- [`skills/skool-intro-video/src/previs.py`](skills/skool-intro-video/src/previs.py) — Generates `public/previs/manifest.json` and mood boards.
- [`skills/skool-intro-video/example/`](skills/skool-intro-video/example/) — Seed script (`script-ours.json`), competitor beat sheet (`script-competitor.json`), and transcripts.
- [`skills/skool-intro-video/prompts/shot-prompts.md`](skills/skool-intro-video/prompts/shot-prompts.md) — Prompt templates for background plates and B-roll.
- [`reference/MASTER_SPEC_v2.md`](reference/MASTER_SPEC_v2.md) — Earlier chart-paper explainer spec reference.

## How to Reuse for a New Video

1. Copy `spec/` (plus `server.mjs`, `public/`, `tools/`) into your new video repo.
2. Replace `spec/skills/skool-intro-video/example/script-ours.json` with your new video's scenes, timing, and `vo` lines.
3. Update `PROMPTS` and `FEELING` in `spec/skills/skool-intro-video/src/previs.py` and run:
   ```bash
   python3 spec/skills/skool-intro-video/src/previs.py --manifest-only
   ```
4. Generate local Flux mood boards (`mflux-generate-flux2 --model flux2-klein-4b --quantize 4`) or DeepInfra frames (`DEEPINFRA_API_KEY=... python3 spec/skills/skool-intro-video/src/previs.py`).
5. Start Kokoro (`bash tools/kokoro/start.sh`) and synthesize all scene voiceovers:
   ```bash
   node tools/kokoro/generate-previs.mjs
   ```
6. Build & render with HyperFrames:
   ```bash
   node tools/hyperframes/build-composition.mjs
   cd public/video && npx hyperframes render --quality draft -o renders/skool-intro-v1.mp4
   ```
7. Review on `/previs`, `/player`, `/review`, and `/sanity`, then deploy with `fly deploy`.
