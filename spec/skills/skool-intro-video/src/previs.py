#!/usr/bin/env python3
"""Previsualisation: one frame per scene, built from the script and the storyboard.

Usage:
  python3 previs.py --manifest-only          # write public/previs/manifest.json (no API calls)
  python3 previs.py --dry-run                # show what would be generated and the cost cap
  DEEPINFRA_API_KEY=... python3 previs.py    # generate pending frames, capped at BUDGET_USD

Rules:
- Existing footage is used first where it is usable (see FOOTAGE).
- Only scenes with no usable footage are generated.
- The API key is read from the DEEPINFRA_API_KEY environment variable. It is never written to disk.
"""
import base64
import json
import os
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
SEED = ROOT / 'spec/skills/skool-intro-video/example/script-ours.json'
OUT = ROOT / 'public/previs'
MODEL = 'black-forest-labs/FLUX-1-schnell'
BUDGET_USD = 2.00
COST_PER_IMAGE_USD = 0.01   # planning estimate; check the DeepInfra dashboard for the real price
MAX_IMAGES = 20

# Usable existing footage, by scene id. Frames were taken from video.mp4.
FOOTAGE = {}
# Scenes that show you on camera only (empty when all scenes have generated mood boards or footage).
PRESENTER_SCENES = set()

STYLE = ('minimal technical line-art illustration, thin white outline icons, charcoal background #121417, '
         'amber #f5b301 and cyan #38bdf8 accents, wide 16:9 composition, lots of empty space, no text, no logos, no real people, no faces')
PROMPTS = {
    'S1': 'a small desktop computer on a wooden desk sending a glowing line up to a distant cloud, coins falling along the line',
    'S2': 'a document hovering above a send button with a cursor paused over it, a feeling of hesitation',
    'S3': 'a checklist beside a small computer, a crossed-out cloud floating above it',
    'S4': 'a padlock resting on a stack of papers on a desk, a faint cloud with a question mark in the distance',
    'S5': 'a pile of coins on one side and a looping arrow with a lightning bolt on the other side',
    'S6': 'a light switch and a glowing bulb, a box opening into stacked layers',
    'S7': 'a grid of memory cells filling with amber light inside a computer outline',
    'S8': 'a branching path from one computer to two different tool icons',
    'S9': 'a computer connected by dotted lines to a magnifying glass, a browser window and a router',
    'S10': 'a stack of documents flowing into a small computer, nothing leaving it',
    'S11': 'a scorecard with bars of different lengths, two columns side by side',
    'S12': 'speech bubbles stacking up next to a computer, a warm invitation',
}

# The feeling each scene should leave with the viewer, plus the audio and motion that carry it.
FEELING = {
    'S1': {'feel': 'curious: "is this a smart move or a mistake?"', 'audio': 'low pulse, light tick on each coin', 'motion': 'B-roll push-in, then line-art draws on'},
    'S2': {'feel': 'recognition: "I have paused like that too"', 'audio': 'quiet pad, a click on the pause', 'motion': 'documents slide, cursor hovers, freeze'},
    'S3': {'feel': 'clear, simple plan', 'audio': 'soft tick per checklist item', 'motion': 'ticks draw in one by one'},
    'S4': {'feel': 'protective, grounded', 'audio': 'steady pad', 'motion': 'split layout draws left then right'},
    'S5': {'feel': 'relief from metered anxiety', 'audio': 'coin ticks speeding up, then calm', 'motion': 'coins fill a grid, loop arrow spins'},
    'S6': {'feel': 'curiosity, honest admission', 'audio': 'switch click', 'motion': 'switch flips, bulb glows'},
    'S7': {'feel': 'concrete, factual', 'audio': 'cells tick on', 'motion': 'grid fills to a line'},
    'S8': {'feel': 'choice, simplicity', 'audio': 'two-note split', 'motion': 'branch draws, code line swaps'},
    'S9': {'feel': 'surprise: the catch', 'audio': 'beat drop, data blips', 'motion': 'dotted lines pulse outward'},
    'S10': {'feel': 'confidence, private work stays home', 'audio': 'steady groove', 'motion': 'documents flow in'},
    'S11': {'feel': 'honest, balanced', 'audio': 'resolving chord', 'motion': 'scorecard cells fill'},
    'S12': {'feel': 'open, humble invitation', 'audio': 'end-card hit', 'motion': 'bubbles stack, end card holds'},
}


def load_scenes():
    return json.loads(SEED.read_text())['scenes']


def build_manifest(scenes):
    OUT.mkdir(parents=True, exist_ok=True)
    items = []
    for s in scenes:
        sid = s['id']
        entry = {
            'id': sid, 'time': s['time'], 'name': s['name'], 'path': s.get('path', 'Core'),
            'framing': s.get('framing', ''), 'stage': f"{sid} · {s['name']}",
            'title': s.get('onscreen', ''), 'vo': s['vo'], 'visual': s.get('visual', ''),
        }
        entry.update(FEELING.get(sid, {'feel': '', 'audio': '', 'motion': ''}))
        vo_audio = f'audio/{sid}.mp3'
        entry['vo_audio'] = vo_audio if (OUT / vo_audio).exists() else None
        gen_img = f'generated/{sid}.png'
        if sid in FOOTAGE:
            entry.update(source='footage', image=FOOTAGE[sid], prompt=None)
        elif sid in PRESENTER_SCENES:
            entry.update(source='presenter', image=None, prompt=None)
        elif sid in PROMPTS:
            done = (OUT / gen_img).exists()
            entry.update(source='generated' if done else 'pending',
                         image=gen_img if done else None,
                         prompt=f'{PROMPTS[sid]}, {STYLE}')
        else:
            entry.update(source='placeholder', image=None, prompt=None)
        items.append(entry)
    (OUT / 'manifest.json').write_text(json.dumps(
        {'model': MODEL, 'budget_usd': BUDGET_USD, 'frames': items}, indent=2, ensure_ascii=False))
    return items


def generate(items, dry_run):
    pending = [f for f in items if f['source'] == 'pending']
    planned = pending[:MAX_IMAGES]
    cost = len(planned) * COST_PER_IMAGE_USD
    print(f'pending frames: {len(pending)} · planned: {len(planned)} · estimated cost ${cost:.2f} (cap ${BUDGET_USD:.2f})')
    if cost > BUDGET_USD:
        sys.exit('estimated cost is over budget; reduce MAX_IMAGES')
    if dry_run:
        for f in planned:
            print(' -', f['id'], f['prompt'][:90] + '…')
        return
    key = os.environ.get('DEEPINFRA_API_KEY')
    if not key:
        sys.exit('DEEPINFRA_API_KEY is not set. Nothing generated.')
    spent = 0.0
    (OUT / 'generated').mkdir(parents=True, exist_ok=True)
    for f in planned:
        if spent + COST_PER_IMAGE_USD > BUDGET_USD:
            print('budget reached, stopping')
            break
        body = json.dumps({'prompt': f['prompt'], 'width': 1280, 'height': 720, 'num_inference_steps': 4}).encode()
        req = urllib.request.Request(
            f'https://api.deepinfra.com/v1/inference/{MODEL}', data=body,
            headers={'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'}, method='POST')
        res = json.load(urllib.request.urlopen(req, timeout=180))
        img = res['images'][0]
        if img.startswith('data:'):
            img = img.split(',', 1)[1]
        (OUT / f'generated/{f["id"]}.png').write_bytes(base64.b64decode(img))
        spent += COST_PER_IMAGE_USD
        print('generated', f['id'])
    build_manifest(load_scenes())
    print(f'done · estimated spend ${spent:.2f}')


if __name__ == '__main__':
    scenes = load_scenes()
    items = build_manifest(scenes)
    if '--manifest-only' in sys.argv:
        print('manifest written:', len(items), 'frames')
    else:
        generate(items, dry_run='--dry-run' in sys.argv)
