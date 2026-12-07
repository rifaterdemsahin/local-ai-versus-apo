# MASTER_SPEC v2 — Chart-Paper + Hybrid Explainer Specification

> Updated from `SPEC_DIGEST.md` (`MASTER_SPEC.md` v1) to formalize dual-design hybrid composition, non-timecode-dependent review feedback, rectangle coordinate selection, and NLE `J/K/L` + `+/-` shuttle controls in the review tool.

---

## 1. Using 2 Different Designs When Needed (Hybrid Design System)

When an explainer combines **two distinct visual registers** (for example: **Design A — Podcast / Puppet Clips** from v1 and **Design B — Chart-Paper & Dark Cockpit Editorial Slides** in HyperFrames):

1. **Keep each design internally consistent**:
   - **Design A (Podcast / Puppet Clips)**: Full-bleed 1920×1080 pre-rendered scenes (`v1_s1`..`v1_s5`), original podcast audio, and a bottom-left `.jre-bar` episode pill.
   - **Design B (Chart-Paper Editorial)**: Light paper (`#F3F0E8`, 96 px grid) for ~70% of narration scenes, alternating with Dark Cockpit (`#0A1020`, 96 px grid) for reframes, rule banners, and CTAs. Never mix Design A puppets onto Design B presenter/editorial slides.
2. **Bridge the two designs with slower, intentional transitions**:
   - Use `1.1s` `power2.inOut` wipes (`OVERLAP = 1.0s`, `GAP = 1.15s`) when switching between Design A and Design B so the visual register shift feels deliberate rather than jarring.
   - Use a **podcast logo ease-in badge** (`.podcast-ease`, positioned high at `top: 120px` so it does not overlap lower callouts) when entering Design A podcast segments.
3. **Audio separation**:
   - Duck background music to `0` during Design A podcast clips; run narration (`ElevenLabs George`, −18 LUFS) + ducked instrumental bed (`lyria2`, `data-volume="0.16"`) during Design B scenes.

---

## 2. Review Tool Specification (`review.html`)

### 2.1 Rectangle Select Tool with 1920×1080 Coordinates
- Toggle **📐 Rect Select** (or press `R`) to draw a bounding box directly over the paused video frame.
- The tool converts pointer coordinates from rendered `<video>` box dimensions into **native `1920×1080` composition coordinates** (`rect=[x, y, w, h]`).
- Clicking **Save Note** automatically attaches the `[x, y, w, h]` rectangle to the note and renders a visual highlight when that note is selected.

### 2.2 Non-Timecode-Dependent (Global) Comments
- Not every review comment belongs to a single timestamp (e.g., global pacing, Master Spec updates, audio mix, or cross-scene design rules).
- Press **`G`** or toggle **🌐 No timecode** in the note composer.
- General notes are saved with `noTc: true, t: null` (displayed as `🌐 GENERAL`), omitted from timeline playhead dots, and exported cleanly in Markdown (`- **[GENERAL] ALL · category · SHOULD**: ...`).

### 2.3 `J / K / L` Shuttle, `+/-` Step Controls & Version History
- **`J` / `K` / `L`**: Standard NLE shuttle (`J` = back step, `K` = play/pause, `L` = forward step) available both as keyboard shortcuts and clickable `.jklbtn` toolbar buttons alongside `◀︎ 1 frame (,)` and `1 frame ▶︎ (.)`.
- **`-` / `+` buttons & keys**: Adjust step size (`0.5s`, `1s`, `2s`, `5s`, `10s`) used by `J/L` and arrow keys.
- **Version Switcher (`versions.json`)**: `#vsel` dropdown switches between rendered versions (`v6 (latest)` / `v5` / `v4`) with per-version `localStorage` notes, a live `#chg` changelog banner above the video, and a collapsible `#histBox` history log.
- **Focus Hygiene**: `<select>`, `<button>`, and `<a>` elements auto-blur on change/click so `J/K/L/Space` always control video playback.

---

## 3. Core Design Tokens & QA Gates (Carried from v1)
- **Format**: `1920×1080`, `30 fps`, `H.264 + 48 kHz AAC`.
- **Typography floor**: `>= 28 px` across all editorial cards, labels, and charts. Prevent multi-line wrapping collisions with `.h` headers (`white-space: nowrap` on bar values).
- **Equal-height comparison cards**: Paired side-by-side cards (e.g. Spectator vs Participant) must share explicit matching `height` values.
- **No overlapping transitions**: Fade out superseded B-roll SVGs before or at the reveal cue and extend media holds to the end of the scene.
