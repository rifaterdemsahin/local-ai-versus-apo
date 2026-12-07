# Changelog

All notable changes to the Delivery Pilot intro video workspace. The app version is in `package.json` and reported by `/healthz`.

## 1.5.0 · Templates in spec/: new video in one command, captured from the latest workflow

- **`spec/templates/`:** `templates.mjs` with `update` (capture the workspace as tokenized templates), `check` (drift guard, now part of `npm run check`), `new` (scaffold and validate a new video repo) and `test` (scaffold in a temp dir and validate). It also has `tokens.json`, a generated `workspace/` and `manifest.json`, and `starter/` (generic home page, `_blank.html` new-page template, generic workflow).
- **`npm run new-video -- <dir> --title "…"`:** fills tokens, writes starter data with tracked `[CONFIRM]`/`[PROOF]` gaps, gives the repo its own token map and templates, then validates by booting the server and requesting every page and API. It writes `TODO-new-video.md` listing story-specific lines to rewrite, plus the ship commands.
- **Spec reconciled:** §0 feature index, §3.1 API reference, §3.2 environment variables, a full §5 navigation, the ☁️ sync step in §9, the seed-normalisation and raw-push rules in §13, and a "reconcile, don't just append" rule in §11. New §15. `spec/workflow.json` after-every-change now includes `templates:update`.

## 1.4.0 · Local ↔ Fly.io sync: both show the latest version

- **Sync:** a local server pulls the shared copy on Fly.io when scripts are read and pushes to it on every save. Merge is by version id, newest edit wins, and seeds are de-duplicated. New `POST /api/sync`. `GET` and `POST /api/scripts` return `sync` status. `SYNC_URL` configures it (off on Fly).
- **UI:** a ☁️ sync step in the save panel, ☁️ / ⚠️ in the pill, sync state on load, and "🔄 Newer version available · click to load" while `/inspiration` is open.
- **Spec:** new §13.

## 1.3.0 · Workflow tracker, 🔔 bell on every page, reminders

- **`/workflow` → 📍 Where we are now:** an animated stage stepper from `spec/workflow.json`, the current stage with live-checked (🔄) and manual tasks, 👉 Do next, 🧭 Direction, an autosaved "what's happening now" note, desktop reminders, an ✅ After every change list (including AGENTS.md) and recent activity.
- **🔔 Bell (`public/assets/bell.js`):** in the top bar of every page. It shows a badge of open tasks (red when a live check fails), a panel with where we are and what to do next, a once-per-session toast, and optional desktop reminders every 15/30/60 min.
- **API:** `GET/POST /api/workflow`. Live checks: `script-gaps`, `script-named`, `kokoro`, `vo-audio`, `render`. `prereqStatus()` is now shared.
- **Spec:** new §12. §10 Definition of done now includes updating AGENTS.md and the workflow. **AGENTS.md:** new "Keep the workflow current" rules.

## 1.2.0 · Autosave on /inspiration

- **⚡ Autosave:** saves 3 s after you stop typing into one rolling `vN (autosave)` version, which is updated in place and checked by reading it back. The pill animates ⟳ Autosaving… → ✅ Autosaved · verified. It retries every 10 s on failure and flushes when the tab is hidden or closed. There's a toggle, on by default.
- **💾 Save / ⌘S** now promotes the rolling autosave to a named version instead of duplicating it.
- **API:** `POST /api/scripts` accepts `autosave` and `replaceId` (rolling-version rule) and records `updatedAt`.
- **Spec:** §9 extended with the autosave pattern.

## 1.1.0 · Kokoro guide & alerts, live prerequisite checks, animated save confirmation

- **`/kokoro` (new, under Prerequisites):** how to use Kokoro and the “Send to Kokoro TTS” Chrome extension. Live readiness stages (server → Docker → container → API → voices), a “👉 What to do next” reminder, auto-check, browser notifications when a stage goes down or comes back, reminders while not ready, an alert log, a voiceover workflow checklist and a try-it TTS box. Spec §8.
- **`/prerequisites`:** Docker and Kokoro status cards with ✅ / ❌ on load, a note that both must be ready for the extension, and links to `/kokoro`.
- **API:** `GET /api/prereq-status` (Docker, Kokoro container found by name or image, health, voices), `POST /api/kokoro/speak` (TTS proxy). `POST /api/scripts` now returns `storage` `{ where, host, bytes }` and `total`.
- **Save confidence (`public/assets/save-status.js`):** animated send → accept → write → read-back verify → ✅ panel, an unsaved/saved pill, ⌘S, and an unsaved-changes guard. Wired into `/inspiration`. Spec §9.
- **Spec:** added §8 Local services, §9 Save confidence UX, §10 Definition of done, §11 Spec iteration protocol. README.md and AGENTS.md added.

## 3.27.0 · Render v4 with real web captures & updated EDL gaps

- **Real Captures in Render v4 (`skool-intro-v4.mp4`):** Captured and integrated live screenshots of `github.com/rifaterdemsahin` (S2), `skool.com/delivery-pilot-8938` (S2), Skool Roadmap (S5), `gateway.deliverypilot.net` (S6), and community photography (`S10-community.jpg` in S7 & S9).
- **Updated `/player`, `/review`, and `/critic`:** Pointed default player and review to `skool-intro-v4.mp4`, updated resolved capture gaps on `/critic`, and bumped EDL next-version target to `v3.28.0 (Render v5)`.

## 3.26.0 · Critic & EDL page, red gap indicators & HyperFrames v3 render

- **Critic & EDL (`/critic`):** Added a 3-stage (Pre-Prod, Prod, Post-Prod) Edit Decision List & Critic page highlighting all Voiceover, Face-Cam A-Roll, and Screen-Capture gaps in red.
- **Red Gaps on `/review`:** Highlighted missing Voiceover & A-Roll gaps visually in red on the `/review` expected panel.
- **HyperFrames v3 (`skool-intro-v3.mp4`):** Word-by-word white/red karaoke subtitles with drop shadows, emojis across scenes, voice-timed components, 5 enterprise company logos + 600+ GitHub repos card in S2, `UNKNOWN > KNOWN` math notation + Autocratic vs Pilots + Self-Learning in S3, and `Note:` + Dramatic Change footage card in S11.

## 3.25.0 · HyperFrames v2 render, animated subtitles & 28-point review feedback

- **Animated subtitles:** Replaced the static bottom caption box with timed, animated subtitles across all 11 scenes.
- **Motion graphics & lower-thirds:** Added concept lower-thirds (`Delivery Pilot`, `Ikigai`, `Forward Deployed Engineer`, Rifat + LinkedIn) and scene-specific animated graphics (4-step hook, Build→Fix→Adapt, AI J-curve, `UNKNOWN → KNOWN`, Gattaca freedom/pilots, Employee vs 1-Person Company, Ikigai Venn, Secure/Adapt/Train + Skool Classroom, Udemy/LinkedIn/HUD/`gateway.deliverypilot.net`, Onsite/Sunday `REC`, and CTA).
- **Render v2:** Rendered `public/video/renders/skool-intro-v2.mp4` and wired it into `/player` and `/review`.
- **Reusable `spec/` & grouped menu:** Moved `docs/` and `skills/` into `spec/` and grouped top navigation into 4 logical dropdowns.

## 3.24.0 · Delivery Pilots meaning, HyperFrames player, Workflow & Sanity

- **Script v14:** S3 now explains why we call them **Delivery Pilots**—as AI takes over continuous integration and routine admin, humans focus on delivering value, bringing resources across vast distances to create abundance. Also includes S1 Skool hook, S2 classroom/skills-gap visual, S5, S6, S7 (`$10,000/month`), and S11 feedback.
- **Previs Kokoro autoplay:** Added Kokoro VO MP3 assets (`S1`–`S11`) and auto-play on `/previs`.
- **HyperFrames + `/player`:** Added `public/video/` HyperFrames composition, `/player` interactive player, and `skool-intro-v1.mp4` render.
- **New pages:** `/workflow` (UML diagrams), `/sanity` (automated asset & pacing check + editorial review), and updated `/prerequisites` (Kokoro + Docker, DeepInfra, local `mflux`).

## 3.23.0 · Tools page and Kokoro set-up

- **Tools page** (menu: 🧰 Tools) explains where everything is installed, how to start and stop Docker and Kokoro, how to test, and troubleshooting.
- **Kokoro text-to-speech** runs in Docker on port 8880, with the model, images and VM disk on the Samsung drive. Scripts in `tools/kokoro/`: `start.sh`, `stop.sh`, `test.sh`, `env.sh`.
- **Docker** runs through Colima. Docker Desktop was not installed, because it needs an admin password.

## 3.22.0 · PDF storyboard sheets

- **⬇ PDF: this frame** prints the frame you are on (for example `/previs#S5`) as one landscape page. **⬇ PDF: all frames** prints one page per frame.
- Each page has four sections: 1 picture, 2 script (voice-over and on-screen text), 3 look and feel (feeling, sound, motion, visual), 4 feedback (your scene notes and general notes).
- The PDF is made by the browser print dialog. Choose **Save as PDF** as the destination.

## 3.21.0 · Music as inspiration only

- **Music card** no longer has a player. It shows each frame's mood, and links to free libraries to browse for inspiration: YouTube Audio Library, Incompetech, Pixabay, Mixkit, Free Music Archive, Freesound. Nothing is played, downloaded or stored.

## 3.20.0 · Notes beside the frame in full screen

- **Full screen** now shows a tall notes column on the left: scene notes, general notes, and **Copy all feedback**. Notes stay in sync with the notes below the player.

## 3.19.0 · Vision line, version in top menu

- **Script v13:** S3 vision adds that humans advance and reach abundance while AI and robotics take on the admin, and that people become more creative and focus on delivering value.
- **Top menu:** two version pills next to the logo, **Script v…** (latest saved script) and **App v…** (deployed app). They use the accent colour so they stand out.

## 3.18.0 · Shareable previs frames, copy animation, script v12

- **Previs URL:** the address changes to the frame you are on (for example `/previs#S8`). Open it to land on that frame. **🔗 Copy link to this frame** copies it.
- **Copy animation:** the copy buttons flash "✓ Copied!" for a moment.
- **Script v12:** feedback from the previs page applied. S8 "the more pilots there are, the less authoritarian the system becomes" (check the wording). S9 records and shares onsite meetings. S10 real-time strategy game analogy. S11 "see you in the community".

## 3.17.0 · Script v11, friendly tone

- **Script v11:** every voice-over line rewritten in a friendly, warm tone. Facts, claims and scene order are the same as v10. Length is about 291 s (728 words), which is under the 7-minute maximum. The S3 and S6 claims are kept as you wrote them.

## 3.16.0 · Previs feedback, full screen and music slots

- **Feedback per scene** with a notes box, saved in the browser. **Copy all feedback** copies every scene note and the general note as one block.
- **Full screen** button shows the mood frame on its own. Arrow keys still work.
- **Music per scene:** each frame shows its mood and sound direction, search links to free libraries (Pixabay, Free Music Archive), and a player for `public/previs/music/<id>.mp3`. No music is bundled: add a track you have checked for licence and credit.

## 3.15.1 · Sample presenter picture on previs

- **Previs page** presenter column now shows `public/assets/presenter-1.png` on every frame except the end card. It is a sample image, not a confirmed photo of you. Replace the file with your own photo when you have one.

## 3.15.0 · Screenplay download

- **Download screenplay** button on the script page. It saves a plain-text `.txt` in screenplay layout: title block, a heading for each scene with its id and timing, action lines (visual, framing, on-screen text), character cues with dialogue, and your review notes in brackets.
- The file is built from the scenes on the page, so it includes unsaved edits. Save a version first to keep a record.

## 3.14.0 · Mood boards focused on feeling

- **Feeling, audio and motion** for every scene: what the viewer should feel, the audio that carries it, and the motion. Shown on the previs page.
- **Six mood-board frames generated** (S1, S3, S4, S5, S6, S9) with DeepInfra FLUX-1-schnell, at 1280×720 PNG, in `public/previs/generated/`. Estimated spend $0.06 (planning estimate; check the DeepInfra dashboard for the real charge).
- **Footage** S8, S10 and S11 are existing footage stills. S2 and S7 still need your footage.
- **Generator fix:** images save as PNG at the scene path.

## 3.13.0 · Previs player and frame plan

- **Previs page** (menu: 🎬 Previs): one frame per scene in the format layout, with its script line, back and forward buttons, play, keyboard keys, and a scene strip.
- **Footage first:** S8, S10 and S11 use existing footage frames from video.mp4. The Monday VIP frame is left out because it conflicts with the Wednesday onsite schedule. The v7 and CTA samples are not used: they have the old deliverypilot.net link and an unconfirmed presenter.
- **Generation:** `skills/skool-intro-video/src/previs.py` generates the six scenes that have no usable footage (S1, S3, S4, S5, S6, S9). It reads `DEEPINFRA_API_KEY` from the environment, with a $2 cap and a 20-image limit. Nothing is generated until a key is provided.

## 3.12.1 · 7-minute target and claims

- **Target:** the video is 7 minutes. Sanity check now targets 6.5–7.5 min (390–450 s).
- **Script v10:** S3 uses the AI jobs and resources claim as Rifat wrote it. S6 uses the recruiter-call claims: about 30k LinkedIn network, about 1% of contractors globally, 40+ contracts delivered.
- **Open:** these are Rifat’s own claims. Keep the numbers accurate before publishing.

## 3.12.0 · Script v9 and storyboard page v1.1

- **Script v9:** storyboard feedback applied to S1 and S3–S11. S7 is now “No hard sales” (no proof scene). Timings are recalculated from word counts. Claims that need evidence are marked [CONFIRM].
- **Length:** v9 is 709 words, about 284 s at 150 wpm. The target is 100–120 s; trimming is the next decision.
- **Storyboard page v1.1:** version label on the page, and the banner shows the latest saved script.

## 3.11.0 · Format layout from the S1 sketch

- **Layout:** stage band on top; title full width under it (y 21–34%); your picture as a tall column bottom-left (x 2–25%, y 43–97%); visual beside it (x 28–95%, y 37–89%); caption under the visual.
- **Source:** the S1 drawing feedback (pen, box and note marks) from the format drawing tool.

## 3.10.0 · Format drawing tool

- **Drawing tool** on the format page: pen, box and numbered notes over the 1920×1080 frame, with undo and clear. Each scene keeps its own drawing in this browser.
- **Collect feedback:** copies every scene’s marks and notes as one block. Positions are % of the frame, from top-left.

## 3.9.0 · Format page

- **Format page** (menu: 🖼️ Format): the 1920×1080 layout every scene follows. Stage at the top, then the title, then the visual content. Your picture sits bottom-left. Pick any scene to preview it from the latest script.
- **Presenter photo slot:** add `public/media/presenter.jpg`. Until then a placeholder shows.
- Layout rules and spec table on the page.

## 3.8.1 · Storyboard shows the latest script

- **Storyboard banner:** shows the newest saved script version, its save time, scene count, word count and runtime, with a link to the script workshop.

## 3.8.0 · Competitor page and readable script

- **Competitor page** (menu: 🆚 Competitor, second item): AI Systems Society's pitch as a readable spoken script, with each scene's on-screen line and our answer, plus their links (skool.com/aisystems and the About page).
- **Script rewritten:** the earlier beat sheet is replaced. Lines are in our own words, not their wording or testimonials.
- **Script page:** the competitor panel now shows “Our answer” instead of “Gap for us”.

## 3.7.1 · AI Systems Society named

- The competitor is named AI Systems Society (skool.com/aisystems) in the sanity checks, the review and the script page headings.

## 3.7.0 · Sanity check and AI review

- **Sanity check** on the script page: runtime against the 60–120 s target, long scenes, missing fields, duplicate ids, open placeholders, unsourced rates/claims, must-have mentions, and the competitor gap checklist. It runs live on the editor.
- **AI review and ideas** on the script page, from `docs/reviews/script-review-v3.md`: the numbers, the quality review, the competitor comparison, and the decisions needed from you.
- **Finding:** v3 is about 435 words, about 174 s at 150 wpm. The earlier “about 100 s” was wrong. Target 100–120 s.

## 3.6.1 · Visual/shot changes in versions

- **Save records changes:** saving a version lists every field changed against the selected version, including the new visual/shot text, in the version notes.
- **Activity shows the text:** visual/shot and other edits in the activity log include the new text.

## 3.6.0 · Automatic version stamp and activity log

- **Version stamp is automatic:** the server fills `{{APP_VERSION}}` into every page. Asset links carry `?v=<version>`, so each release loads fresh files.
- **Your updates are logged:** edits to scenes, feedback notes, added/moved/deleted scenes, copies, version opens and saves appear under *Your updates on this page* on the script page. Edits are batched every 2.5 seconds, and flushed before a save.
- **Activity API:** `GET /api/activity` (latest 150) and `POST /api/activity` (`{action, detail}`). Stored with the script versions, capped at 300 entries.

## 3.5.1 · Fix stale script page

- **Script page:** static files now revalidate on every load (`no-cache`), so a browser no longer runs an old `script.js` after a deploy. This fixes `Cannot read properties of null (reading 'value')`.

## 3.5.0 · OKRs updated from script content

- **OKR menu:** OKRs is now the first menu item.
- **Statuses:** O1.KR1, O2.KR1, O2.KR2, O3.KR2, O4.KR1 and O4.KR2 are In progress, because script v3 already covers the mission, onsite cities, roadmap and free courses. Footage (O1.KR2) and publishing (O1.KR4) stay Not started.
- **OKR page v1.3:** status storage moved to `dp-okr-status-v3`, so the new seeded statuses apply.
- **Copy cleanup:** the About page and skill checklist no longer say Monday; the schedule is weekly on Eventbrite, mostly Wednesdays, dates to confirm.

## 3.4.0 · Script workshop split view

- **Split view:** our editable script on the left, the competitor reference on the right (read only, sticky, with its own version selector).
- **Copy feedback:** per-scene feedback notes and general notes, copied as one block with the script version.
- **Versioning:** a version selector at the top of the script page, plus the history list below.

## 3.3.0 · OKR page v1.2: collect and clear

- **OKR page v1.2:** "Collect feedback" copies all notes as one block, then clears them. Notes stay if the copy fails.
- **Feedback rounds:** the page counts rounds collected in this browser.
- **Statuses updated:** O1.KR1 (script v3 exists) and O3.KR2 (script versions saved) are In progress. Everything else stays Not started until footage is shot.
- **Round 1 applied:** the Round 1 notes are now in script v3, and the old v1 notes are removed from the browser.
- **Menu badge:** counts the notes waiting to be collected.

## 3.2.0 · Start board, feedback loop, OKRs

- **Prerequisites** page: live checks, setup checklist, tabbed commands, tool matrix (menu: ✅).
- **Storyboard** page: visual start board with one card per scene and a reference frame; Full / Path A / Path B cut selector.
- **Feedback notes** on the storyboard: per-scene and general notes, one-click bulk copy for review.
- **OKRs** page (menu: 🎯): what we understood, open questions, key results with status and feedback. Items with feedback show ✓, and the menu shows the count.
- **Script v3**: feedback applied. Proof scene (Sude, Marianna pending permission), weekly onsite on Eventbrite (mostly Wednesdays), Sunday live, rates vary by locale, free courses for students.
- Version shown in the menu, reported by `/healthz`.

## 3.1.0 · Two paths and own face-cam format

- Script v2: Delivery Pilot (business owners) and Forward Deployed Engineer paths.
- Landscape 1920×1080, own face and voice, teleprompter view.
- Onsite cities: Cambridge, London, Reading, Oxford. Community members as partners.
- Mission and vision on the About page; walkthrough reference and transcript.

## 3.0.0 · Pivot to the Skool intro video

- Removed the Cloudflare Worker, journey, push and permissions pages.
- Script workshop with versioned store, storyboard, sample videos, master spec v3, skill folder.
- Deployed to Fly.io (`skool-intro-video`) with a persistent volume.
