"""Compare the web player's joined samples with the desktop Pad's (tangliengim_audio_joins.py)."""

import base64
import json
import random
import subprocess
import sys
import tempfile
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'desktop'))
sys.path.insert(0, str(ROOT / 'tools'))
import tangliengim_audio_joins as joins  # noqa: E402
from build_audio_voice import update_voice_files  # noqa: E402

AUDIO = ROOT / 'public' / 'audio'
# Each name is a recording; "," starts a new phrase and "+" marks an English cluster's helper.
PHRASES = [
    'li2',                              # A lone syllable plays exactly as recorded.
    'su5 liam5', 'or5 bin1 to2',        # Flowing sounds blend.
    'lau3 su1', 'lan3 ko3', 'ban3 it3', # A low tone 3 that opens a phrase keeps its ending.
    'tak3 rit1', 'it1 tit1', 'phork1 but3 koan2', 'pak1 hong1',     # Checked syllables.
    'kue4 tiau4', 'ka4 si3', 'li2 kue4 si3', 'kong4 we5',           # Tone 4 before a syllable.
    'am2 me4', 'kau2 york1', 'to1s wi5',
    'tan2, tan2 jit3 e3, li2, li2 kong1 si1s mih1',
    's3+ le4', 'li2 s3+ h3+ tai2',
    'li2 si3 teh1 khau3', 'jit1 e3 gi3 bun5 jin5 hap3 li2 a3',
]
# Every kind of join, with recordings nobody picked.
RANDOM_PHRASES = 12


def parse(text, recordings):
    segments = []
    phrases = text.split(', ')
    for phrase in phrases:
        names = phrase.split()
        for index, name in enumerate(names):
            stem = name.rstrip('+')
            tone = stem.rstrip('s')[-1]
            segments.append({
                'file': '/public/audio/' + recordings[stem].relative_to(AUDIO).as_posix(), 'tone': tone,
                'trimStart': index > 0, 'trimEnd': index < len(names) - 1,
                'shortOverlapFinal': stem[:-1][-1] in 'ptkh' and len(stem) > 2,
                'englishClusterHelper': name.endswith('+'),
            })
    return segments


def main():
    update_voice_files()
    recordings = {path.stem: path for path in sorted(AUDIO.glob('?/*.wav'))}
    chooser = random.Random(5)
    plain = [stem for stem in recordings if stem[-1] in '12345']
    texts = PHRASES + [' '.join(chooser.sample(plain, 4)) for _ in range(RANDOM_PHRASES)]
    phrase_list = AUDIO / 'phrases' / 'phrases.json'
    recorded = json.loads(phrase_list.read_text(encoding='utf-8')) if phrase_list.is_file() else {}
    texts += [key for key in sorted(recorded)[:1]] + [f'su5 liam5, {key}, li2 si3' for key in sorted(recorded)[-1:]]
    sources, cases = {}, []
    with tempfile.TemporaryDirectory(prefix='tangliengim-pcm-') as folder:
        output = Path(folder) / 'expected.wav'
        for text in texts:
            segments = parse(text, recordings)
            for segment in segments:
                path = ROOT / segment['file'].lstrip('/')
                sources[segment['file']] = path
                sources[f"{segment['file'].rsplit('/', 1)[0]}/voice.json"] = path.parent / 'voice.json'
            assert joins.write_joined_wav([{
                'path': ROOT / segment['file'].lstrip('/'), 'tone': segment['tone'],
                'trimStart': segment['trimStart'], 'trimEnd': segment['trimEnd'],
                'checked': segment['shortOverlapFinal'], 'cluster': segment['englishClusterHelper'],
            } for segment in segments], output), text
            cases.append({'name': text, 'segments': segments,
                          'expected': base64.b64encode(output.read_bytes()).decode('ascii')})
    for name in recorded.values():
        sources[f'/public/audio/phrases/{name}'] = AUDIO / 'phrases' / name
    if recorded:
        sources['/public/audio/phrases/phrases.json'] = phrase_list
    payload = {'sources': {key: str(path) for key, path in sources.items()}, 'cases': cases}
    subprocess.run(['node', str(ROOT / 'tools/check_audio_pcm.cjs')],
                   input=json.dumps(payload), text=True, check=True, cwd=ROOT)


if __name__ == '__main__':
    main()
