#!/usr/bin/env python3
"""Generate the voice lines of "Joey Rides to School" (bike/) with Kokoro, like tools/generate-voice.py does
for the other games: same voice, same pacing by mood, same loudness.

Reads LINES from bike/game.js and writes bike/voice/<line>.mp3 plus bike/voice/voices.json.

  python3 tools/generate-bike-voice.py --model kokoro-v1.0.onnx --voices voices-v1.0.bin
  python3 tools/generate-bike-voice.py ... --only cat,catSaved      # redo a few lines
"""
import argparse, importlib.util, json, os, re, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('gv', os.path.join(ROOT, 'tools', 'generate-voice.py'))
gv = importlib.util.module_from_spec(spec); spec.loader.exec_module(gv)


def read_lines():
    src = open(os.path.join(ROOT, 'bike', 'game.js'), encoding='utf-8').read()
    block = src[src.index('const LINES = ['):]
    block = block[:block.index('];')]
    out = []
    for m in re.finditer(r"\{ k: '([A-Za-z0-9_]+)', t: (?:'([^']*)'|\"([^\"]*)\"), m: '([a-z,]+)' \}", block):
        out.append((m.group(1), m.group(2) if m.group(2) is not None else m.group(3), m.group(4).split(',')))
    if not out:
        sys.exit('no lines found in bike/game.js')
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--model', required=True)
    ap.add_argument('--voices', required=True)
    ap.add_argument('--voice', default='af_heart')
    ap.add_argument('--warmth', type=float, default=1.03)
    ap.add_argument('--only', help='comma-separated line keys to (re)generate')
    a = ap.parse_args()
    kokoro = gv.Kokoro(a.model, a.voices)
    voice = gv.voice_style(kokoro, a.voice)
    lines = read_lines()
    out_dir = os.path.join(ROOT, 'bike', 'voice'); os.makedirs(out_dir, exist_ok=True)
    only = set(a.only.split(',')) if a.only else None
    tmp = tempfile.mkdtemp()
    for key, text, moods in lines:
        if only and key not in only:
            continue
        speed = round(sum(gv.PACE.get(m, 1) for m in moods) / len(moods), 3)
        wav = os.path.join(tmp, key + '.wav')
        gv.synth(kokoro, voice, gv.spoken_text(text), speed, wav)
        gv.to_mp3(wav, os.path.join(out_dir, key + '.mp3'), a.warmth)
        print(f'{key:14} pace {speed}  "{text}"')
    have = {k: k + '.mp3' for k, _, _ in lines if os.path.exists(os.path.join(out_dir, k + '.mp3'))}
    json.dump(have, open(os.path.join(out_dir, 'voices.json'), 'w'), indent=1)
    print(f'bike/voice/voices.json lists {len(have)} of {len(lines)} lines')


if __name__ == '__main__':
    main()
