---
name: skool-intro-video
description: Build a ~90-second landscape (1920x1080) intro video for a Skool community from the creator's own face-cam and voice, with two paths (business owners and Forward Deployed Engineers). Covers facts, script with versions, teleprompter, storyboard, cuts and QA. Modeled on viral-explainer-skill from cartoon-explainer-videos.
---

# Skool Intro Video Skill

Turns a Skool community's About copy and your own face-cam recording into a ~90-second landscape intro video with two paths (Delivery Pilot for business owners, Forward Deployed Engineer for builders). You shoot your own face and speak your own voice; the script, storyboard and cut lists drive the edit.

Canonical spec: [`docs/MASTER_SPEC_v3.md`](../../docs/MASTER_SPEC_v3.md). This file is the operating procedure; the spec is the contract.

## Inputs

1. **About copy** (source of truth for claims): the Skool About page. Currently `example/script-ours.json` is built from the updated Delivery Pilot About copy.
2. **Sample videos** you already have (for pacing, not for copying): transcripts in `example/transcripts.md`.
3. **Competitor reference** (structure only): `example/script-competitor.json`. Study beats; never copy their claims, prices or testimonials.
4. **Real proof** from members, with permission. If there is none, the scene stays a `[PROOF: …]` placeholder. Do not invent results, reviews or guarantees.

## Pipeline

1. **Facts first.** Every number or claim in the voiceover must trace to the About copy or to a source you can point to. Write the source next to the claim in the script notes.
2. **Script.** 6–9 scenes, ~140–150 wpm, short declarative sentences. Each scene has: id, time, name, voiceover, on-screen text, visual. Iterate in the Script workshop (`/script`) and save a version for each checkpoint.
3. **Storyboard.** Each scene gets one visual idea and one motion idea. Check the timeline on `/storyboard`: no scene longer than 9 seconds, no scene without on-screen text unless it is a deliberate breath.
4. **Plates and B-roll.** Use `prompts/shot-prompts.md`. Keep backgrounds free of readable text and logos; put all text in the layout layer so it can be corrected without regenerating art.
5. **Face cam and voice.** Shoot each scene on your own camera and mic, using the framing in the script (face full, face + screen, face + B-roll, end card). Read from the teleprompter view on `/script`. No text-to-speech.
6. **Cuts.** Build the full video, then a Path A cut (core + business owners) and a Path B cut (core + FDE) from the storyboard's cut selector. Render 1920x1080, 30 fps, H.264 + AAC, around -14 LUFS.
7. **QA gate** (all must pass before publishing):
   - Every bracketed `[ … ]` placeholder in the script is resolved or removed.
   - Every claim in the voiceover matches the About copy or a sourced fact.
   - The Skool link on the end card matches the community URL.
   - On-screen text is at least 40 px at 1920 wide and stays inside the safe area.
   - Audio peaks below -1 dBTP, integrated loudness about -14 LUFS.
   - Every `[CONFIRM …]` value (day rate by locale, onsite dates) is verified.

## Status

| Stage | State |
|---|---|
| Script workshop with versions | Built (`/script`) |
| Storyboard from live script | Built (`/storyboard`) |
| Sample transcripts and frames | Built |
| Teleprompter and face-cam framing | Built (`/script`, framing field) |
| Two-path cuts | Built (`/storyboard` cut selector) |
| Edit and render | Manual in your editor; the cartoon pipeline is a reference, not ported |
| Publish to Skool | Manual upload, by you |

## Do not

- Do not invent member results, reviews, guarantees or scarcity.
- Do not copy another creator's script, numbers or wording.
- Do not put secrets in the script, the skill or the repo.
