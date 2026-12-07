# SETUP: skool-intro-video

## 1. Run the workspace locally

Requirements: Node 20+ (no npm packages needed).

```bash
cd skool-intro-video
npm start            # http://localhost:8080
```

Script versions are written to `data/scripts.json` (git-ignored). Delete that file to reset to the seed in `example/`.

## 2. Make the storyboard frames and web copies from your samples

Requirements: `ffmpeg` (Homebrew: `brew install ffmpeg`).

```bash
V=~/Downloads/Delivery-Pilot-Short-2026-11-23/Delivery-Pilot-Short-v7.mp4
ffmpeg -i "$V" -vf "fps=1/4.5,scale=360:-2" -q:v 4 public/storyboard/v7_%02d.jpg
ffmpeg -i "$V" -c:v libx264 -crf 28 -preset slow -vf scale=540:960 -c:a aac -b:a 96k -movflags +faststart public/media/delivery-pilot-v7-sample.mp4
```

## 3. Transcripts (optional, for re-checking your takes)

```bash
python3.14 -m venv .venv && .venv/bin/pip install faster-whisper numpy
```

Decode audio with ffmpeg and pass the samples to the model; the base model is fine for a draft. Correct the output by hand against the script.

## 4. Face cam and own voice

Record each scene yourself, 1920x1080 landscape, 30 fps. Use the same mic for every take, and keep it 20–30 cm from your mouth. Name files by scene id (`S1_take2.mov`). Read the script from `/script`, teleprompter view, one scene at a time. No text-to-speech.

## 5. Deploy to Fly.io

The app needs a persistent volume so script versions survive redeploys.

```bash
fly auth whoami
fly apps create skool-intro-video            # skip if it exists
fly volumes create dp_data --size 1 --region ams -a skool-intro-video
fly deploy -a skool-intro-video
fly status -a skool-intro-video
```

Check: `https://skool-intro-video.fly.dev/healthz` returns `{"ok":true}`.

If the app name is taken, pick another and update `app` in `fly.toml` and the links in `README.md`.

## 6. Change the community link

The Skool URL appears in `public/assets/nav.js`, `public/index.html` and `skills/skool-intro-video/example/script-ours.json` (S8). Update all three together.
