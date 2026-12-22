#!/usr/bin/env python3
"""Générer les annonces manquantes avec la voix d’origine de Copilote R12.
Catalogue et enregistrements : outils/phrases.mjs → voix/*.mp3 et js/voix.js.

Deux moteurs, au choix dans VOIX : Qwen3-TTS (par défaut : prend la voix de l'enregistrement « outils/modele.wav », dont le texte
est dans « outils/modele.txt » ; cette voix a été créée de toutes pièces, elle n'imite personne) ou Supertonic (VOIX=F1 à F5). Chaque phrase est réécoutée par une
reconnaissance vocale ; si elle n'est pas bien comprise, elle est redite et la meilleure prise est gardée.
Installation : pip install qwen-tts (ou supertonic) faster-whisper num2words scipy ; il faut aussi node et ffmpeg.
Utilisation : python3 outils/voix.py [part/total]   (ex. 1/2 et 2/2 en parallèle), puis python3 outils/voix.py index
Pour changer de voix : vider voix/, relancer, et changer le nom du cache VOICE dans sw.js.
"""
import difflib, json, os, pathlib, re, subprocess, sys, unicodedata

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'voix'
OUT.mkdir(exist_ok=True)
phrases = json.loads(subprocess.check_output(['node', str(ROOT / 'outils/phrases.mjs')], encoding='utf-8'))


def index():
    ids = {i for i, _ in phrases}
    have = sorted(p.stem for p in OUT.glob('*.mp3') if p.stem in ids)
    for p in OUT.glob('*.mp3'):
        if p.stem not in ids:
            p.unlink()  # phrase disparue de l'app
    (ROOT / 'js/voix.js').write_text(
        "// Phrases enregistrées dans voix/ (noms de fichier). Écrit par outils/voix.py : ne pas modifier à la main.\n"
        f"export const CLIPS = new Set('{' '.join(have)}'.split(' ').filter(Boolean));\n", encoding='utf-8')
    print(len(have), 'phrases sur', len(phrases), '-', round(sum(p.stat().st_size for p in OUT.glob('*.mp3')) / 1e6, 1), 'Mo')


if sys.argv[1:] == ['index']:
    index()
    sys.exit()

import numpy as np
from faster_whisper import WhisperModel
from num2words import num2words
from scipy.signal import resample_poly

part, total = map(int, (sys.argv[1] if len(sys.argv) > 1 else '1/1').split('/'))


def words(s):
    """Nombres en toutes lettres : « 0100 » se dit chiffre par chiffre, « 22,84 » se dit « vingt-deux virgule quatre-vingt-quatre »."""
    n = lambda x: num2words(int(x), lang='fr')
    s = re.sub(r'\b0\d+\b(?!,)', lambda m: ' '.join(n(c) for c in m[0]), s)
    def dec(m):
        a, b = m[1], m[2]
        return f"{n(a)} virgule {' '.join(['zéro'] * (len(b) - len(b.lstrip('0'))) + ([n(b.lstrip('0'))] if b.lstrip('0') else []))}"
    s = re.sub(r'(\d+),(\d+)', dec, s)
    s = re.sub(r'\b1 (seconde|minute)', r'une \1', s)
    s = re.sub(r'\b([2-6])1 (secondes|minutes)\b', lambda m: n(m[1] + '0') + ' et une ' + m[2], s)
    s = re.sub(r'^Case (\d+) passée\.', r'La case \1 est passée.', s)  # « Case » en tête d'une phrase très courte est dit « kèze »
    s = re.sub(r'^Case (\d+), arrêt\.', r'À la case \1, arrêt.', s)
    s = re.sub(r'^Parfait\.$', "C'est parfait.", s)
    s = re.sub(r'\bfils de bougie', 'fil de bougie', s)  # sinon la voix dit « fiss »
    s = re.sub(r'\bcommencer\b', 'commencé', s, flags=re.I)  # sinon la voix peut dire « commensaire »
    s = re.sub(r'\bT0(\d)(\d)\b', lambda m: 'T zéro ' + ('zéro ' + n(m[2]) if m[1] == '0' else n(m[1] + m[2])), s)  # télécommandes T008 et T010
    s = re.sub(r'\bP([12])\b', r'P \1', s)
    s = re.sub(r'\bAA\b', 'A A', s)
    s = re.sub(r'\brs ?(\d)', r'èr esse \1', s, flags=re.I)
    return re.sub(r'\d+', lambda m: n(m[0]), s)


def norm(s):
    s = unicodedata.normalize('NFD', words(s).lower().replace('taïm', 'tim'))
    return re.sub(r'[^a-z]', '', s)


NAME = os.environ.get('VOIX', str(ROOT / 'outils/modele.wav'))
if NAME.endswith('.wav'):
    import torch
    from qwen_tts import Qwen3TTSModel
    torch.set_num_threads(max(1, 4 // total))
    tts = Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-Base', device_map='cpu', dtype=torch.float32)
    model = tts.create_voice_clone_prompt(ref_audio=NAME, ref_text=pathlib.Path(NAME).with_suffix('.txt').read_text(encoding='utf-8').strip())
    SR = 24000

    def speak_all(texts, attempt):
        torch.manual_seed(attempt * 7 + 1)
        w, _ = tts.generate_voice_clone(text=texts, language=['French'] * len(texts), voice_clone_prompt=model * len(texts), max_new_tokens=int(12.5 * (4 + max(map(len, texts)) * .11)))
        return [np.asarray(x, 'float32') for x in w]
else:
    from supertonic import TTS
    tts = TTS(auto_download=True)
    style = tts.get_voice_style(voice_name=NAME)
    SR = tts.sample_rate

    def speak_all(texts, attempt):
        np.random.seed(attempt * 7 + 1)
        return [tts.synthesize(t, voice_style=style, lang='fr', total_steps=16, speed=.97)[0].squeeze().astype('float32') for t in texts]

ear = WhisperModel('small', device='cpu', compute_type='int8', cpu_threads=max(1, 4 // total))


def trim(a):
    e = np.abs(a) > 0.007
    k = np.flatnonzero(e)
    return a[max(0, k[0] - int(.05 * SR)):k[-1] + int(.14 * SR)] if len(k) else a


def save(i, a):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', 'highpass=f=70,loudnorm=I=-17:TP=-1.5:LRA=9', '-ar', '32000', '-codec:a', 'libmp3lame', '-compression_level', '0', '-b:a', '48k', str(OUT / f'{i}.mp3')], input=a.tobytes(), check=True)


def listen(clips):
    """Réécoute plusieurs prises d'un coup (moins de 30 s), séparées par un silence ; rend le texte entendu pour chacune."""
    gap, parts, spans, t = np.zeros(int(.9 * 16000), 'float32'), [], [], 0.
    for a in clips:
        b = resample_poly(a, 160, SR // 100).astype('float32')
        parts += [gap, b]; t += .9; spans.append((t, t + len(b) / 16000)); t += len(b) / 16000
    segs, _ = ear.transcribe(np.concatenate(parts + [gap]), language='fr', beam_size=1, word_timestamps=True, condition_on_previous_text=False, initial_prompt='Terratrip, C L R, T S D, F R Z, D I S sète, Cal sète, Time, Probe, roadbook.')
    out = [''] * len(clips)
    for w in (w for q in segs for w in (q.words or [])):
        m = (w.start + w.end) / 2
        out[min(range(len(spans)), key=lambda k: max(spans[k][0] - m, m - spans[k][1], 0))] += w.word
    return out


def listen_all(batch, clips):
    out, k = [], 0
    while k < len(clips):  # par groupes courts : la réécoute tient dans une fenêtre de 30 s
        j, n = k + 1, len(batch[k][1])
        while j < len(clips) and n + len(batch[j][1]) < 260:
            n += len(batch[j][1]); j += 1
        out += listen(clips[k:j]); k = j
    return out


todo = sorted(((i, t) for i, t in phrases[part - 1::total] if not (OUT / f'{i}.mp3').exists()), key=lambda x: len(x[1]))
first = set(os.environ.get('DABORD', '').split())  # phrases à enregistrer avant les autres
todo = [x for x in todo if x[0] in first] + [x for x in todo if x[0] not in first]
best = {}
for attempt in range(4):
    again = []
    while todo:
        batch, n = [], 0  # phrases de longueur voisine, dites et réécoutées ensemble
        while todo and len(batch) < 10 and (not batch or n + len(todo[0][1]) < 460):
            n += len(todo[0][1]); batch.append(todo.pop(0))
        clips = [trim(a) for a in speak_all([words(t) for _, t in batch], attempt)]
        for (i, text), a, heard in zip(batch, clips, listen_all(batch, clips)):
            s = difflib.SequenceMatcher(None, norm(text), norm(heard)).ratio() - (.3 if len(a) / SR > 2.5 + len(text) * .13 else 0)
            if s > best.get(i, -1):
                best[i] = s; save(i, a)
            if best[i] < .88:
                again.append((i, text))
            print(f'{attempt}\t{s:.2f}\t{i}\t{text}\t{heard.strip()}', flush=True)
    todo = again
