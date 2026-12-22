"""Voix de synthèse hors ligne. Les noms de fichiers viennent toujours de phrases.mjs."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys

import numpy as np
from num2words import num2words
import pyloudnorm as pyln
from scipy.signal import butter, resample_poly, sosfilt
import lameenc
from supertonic import TTS

ROOT = Path(__file__).resolve().parents[1]
RATE = 32000
METER = pyln.Meter(RATE)
REPLIQUES = {
    'k0nvbq': 'Solution. Appuie sur D I S sète, puis tape zéro, zéro, sept, huit et cinq. Appuie sur C L R du bas pour valider, et encore une fois pour le partiel.',
    '1v6329g': 'Contrôle numéro sisse.',
    'yd4yp2': 'Roule jusqu’à la case numéro sisse.',
    '69vl4v': 'Roule jusqu’à la case numéro disse.',
    '1xrzjas': 'Le partiel affiche vingt-trois virgule disse. Entre 2310 dans C 2. Appuie sur Cal. C 2 égale 0100 s’affiche. Appuie sur Cal sète. Tape deux, trois, un, zéro. Valide avec C L R du bas.',
    '3141wo': 'Après la base, le partiel affiche vingt-trois virgule disse. Enregistre le bon numéro dans C 2.',
    '1ripawf': 'Non, l’étalonnage est bon. On a un virgule vingt dans les deux cas, puis un écart constant. Essaie encore.',
    '1uneduy': 'C’est bon, la voix est activée. Je te guide !',
    'qwws9c': 'Je suis là pour te guider, pendant les leçons et sur la piste. On y va ensemble ?',
    'siz867': 'Bonjour ! On commence ensemble ? Première étape sur neuf, la prise en main. Tu vas découvrir les touches et les deux écrans du Terratrip. Quand tu es prêt, appuie sur le grand bouton jaune.',
    'lphke9': 'Bonjour ! On reprend la première étape sur neuf, la prise en main. On va revoir les touches et les deux écrans du Terratrip. Quand tu es prêt, appuie sur le grand bouton jaune.',
    '1vx65xx': 'Bonjour ! On passe à la deuxième étape sur neuf. On va voir ensemble ce qui distingue les deux compteurs, le total et le partiel. Pour commencer, appuie sur le grand bouton jaune.',
    '13vdeye': 'Bonjour ! Troisième étape sur neuf. On va faire nos premiers kilomètres sur la piste. On va suivre le rôde-bouque ensemble, case par case. Appuie sur le grand bouton jaune.',
    '1tnsey9': 'Bonjour ! On arrive à la quatrième étape sur neuf. Tu vas étalonner le Terratrip sur un kilomètre, avec la méthode zéro un zéro zéro. Quand tu es prêt, appuie sur le grand bouton jaune.',
    '1qan960': 'Bonjour ! On passe à la cinquième étape sur neuf. Le Terratrip mesure mal les distances ? On va vérifier son étalonnage et le corriger ensemble. Appuie sur le grand bouton jaune.',
    '1wfkhrh': 'Bonjour ! Septième étape sur neuf. Si tu te trompes de piste, comment le remarquer et retrouver ton chemin ? On va le voir ensemble. Appuie sur le grand bouton jaune.',
    '36809u': 'Bonjour ! Huitième étape sur neuf. On va apprendre à tenir la bonne moyenne, sans prendre d’avance ni de retard. Quand tu es prêt, appuie sur le grand bouton jaune.',
    'vf2c0w': 'Bonjour ! Te voilà à la neuvième et dernière étape. Cette fois, tu vas faire tout le parcours, du départ à l’arrivée. Pour te lancer, appuie sur le grand bouton jaune.',
    '88npzp': 'Bravo, c’est réussi ! Tu peux appuyer sur Suivant.',
    'kaqth9': 'Bravo, c’est réussi ! Tu peux appuyer sur Terminer.',
    '1hhz74r': 'À toi de jouer ! L’étape repart de zéro.',
    'i4ni4c': 'Tu as besoin d’aide ? Appuie sur Une piste, ou sur Montre-moi.',
    '6ywsq6': 'Bravo, tu as terminé la leçon ! Tu peux passer aux parcours.',
    'w1kewh': 'Total effacé. Tu as maintenu la touche C L R du haut pendant trois secondes. En piste, tu perds la référence de toutes les cases du roadbook. Recale avec D I S sète sur un repère confirmé.',
    '2acsgl': 'C L R du bas, pour remettre le partiel à zéro immédiatement, ou pour valider une saisie.',
    'p3w83e': 'Non, pour changer de sonde, fais un appui bref sur la touche Probe. Essaie encore.',
    '1gjo6e7': 'À la borne Cal un virgule zéro zéro, lis le partiel. Par exemple,',
    'dn8a4n': 'Bonjour ! On reprend à la sixième étape sur neuf. Tu as pris le mauvais chemin ? On va voir ensemble comment retrouver tes repères. Appuie sur le grand bouton jaune.',
    '1s5q4pa': 'À la case numéro six, arrêt.',
    '1spahpz': 'À la case numéro cinq, arrêt.',
    '1g4rf78': 'À la case numéro quatre, arrêt.',
    'junwxx': 'Réponse un. Il compte trop, de trois virgule cinq pour cent. Ça fait trente-cinq mètres de trop par kilomètre.',
    '1okjyj8': 'Pé un, c’est la sonde un. Pé off, rien ne compte. Pé deux, c’est la sonde deux, si elle est installée.',
    '94t08e': 'On tape zéro, neuf, quatre, puis un.',
    'ogtoq2': 'Taïme sète, pour régler l’heure avec quatre chiffres au maximum. Pour neuf heures quarante et une, tape d’abord zéro et neuf. Ensuite, tape quatre et un. C L R du bas démarre l’heure. Une heure invalide affiche Erreur.',
    'uxsw4h': 'Taïme sète. Tape zéro, neuf, quatre, puis un. Valide avec C L R du bas.',
    'au8f7': 'Cal, puis Cal sète. Tape deux, deux, huit, quatre. Valide avec C L R du bas.',
    '1e3zfmq': 'Roule jusqu’à la case numéro onze.',
    'fw7h1n': 'Cal affiche cé un.',
    'o7ypcs': 'Cal affiche cé deux.',
    '4p2e2c': 'Cal, cé deux est en service.',
}


def nombre(n):
    return num2words(int(n), lang='fr')


def oral(key, phrase):
    s = REPLIQUES.get(key, phrase)
    distance = re.fullmatch(r'Prochaine case dans (\d),(\d) kilomètres\.', s)
    if distance:
        km, reste = map(int, distance.groups())
        unite = 'kilomètre' if km == 1 else 'kilomètres'
        s = f'Prochaine case, dans {km} {unite} et {reste * 100} mètres.'
    s = re.sub(r'^Case (\d+) passée\.', r'Tu as passé la case numéro \1.', s)
    s = s.replace('ex. ', 'par exemple, ')
    s = re.sub(r'\bkm\b', 'kilomètre', s)
    for label, pronunciation in {
        'C L R': 'cé elle ère', 'T S D': 'té esse dé', 'D I S': 'dé i esse',
        'F R Z': 'effe ère zède', 'Terratrip': 'Terra Trip', 'roadbook': 'roude bouque',
        'Probe': 'prôbe',
        '2 A grillé': 'deux ampères grillé', 'kilomètres-heure': 'kilomètres par heure',
        'Ce que tu vas faire.': 'Voici ce que tu vas faire :',
        'La suite.': 'La suite,', 'Bravo, réussi !': 'Bravo, c’est réussi !',
    }.items():
        s = s.replace(label, pronunciation)
    s = re.sub(r'\bC ([12])\b', r'cé \1', s)
    s = re.sub(r'\brs ?(\d)', r'ère esse \1', s, flags=re.I)
    s = re.sub(r'\b(\d\d):(\d\d)\b', lambda m: f'{nombre(m[1])} heures {nombre(m[2])}', s)
    s = re.sub(r'(?<![\d,])1 (seconde|minute)s?\b', r'une \1', s)
    s = re.sub(r'(?<![\d,])1 kilomètres\b', 'un kilomètre', s)

    def decimal(m):
        digits = m[2]
        rest = digits.lstrip('0')
        parts = ['zéro'] * (len(digits) - len(rest))
        if rest:
            parts.append(nombre(rest))
        return nombre(m[1]) + ' virgule ' + ' '.join(parts)
    s = re.sub(r'(\d+),(\d+)', decimal, s)
    s = re.sub(r'\b0\d+\b', lambda m: ' '.join(nombre(d) for d in m[0]), s)
    s = re.sub(r'\d+', lambda m: nombre(m[0]), s)
    s = s.replace('et un secondes', 'et une secondes')
    s = s.replace('dix-sept secondes', 'diss sète secondes')
    s = re.sub(r'^sept secondes', 'Sète secondes', s)
    s = s.replace('neuf heures quarante et un.', 'neuf heures quarante et une.')
    return s.replace('’', "'").replace(' ; ', ', ').replace(' : ', ', ')


def master(audio, sr):
    """Conserve les consonnes et les respirations, raccourcit les blancs prolongés."""
    x = resample_poly(audio, RATE, sr)
    x = sosfilt(butter(2, 68, 'highpass', fs=RATE, output='sos'), x)
    frame = RATE // 100
    blocks = x[:len(x)//frame*frame].reshape(-1, frame)
    active = np.flatnonzero(np.mean(blocks**2, axis=1) > 0.003**2)
    if not len(active):
        raise ValueError('Prise silencieuse')
    start = max(0, active[0] - 5)
    parts = []
    for k in np.flatnonzero(np.diff(active) > 42):
        a, b = active[k] + 17, active[k + 1] - 15
        parts.append(x[start*frame:a*frame].copy())
        parts[-1][-frame:] *= np.linspace(1, 0, frame)
        x[b*frame:(b+1)*frame] *= np.linspace(0, 1, frame)
        start = b
    parts.append(x[start*frame:(active[-1]+14)*frame])
    y = np.concatenate(parts)
    y[:frame] *= np.linspace(0, 1, frame)
    y[-frame:] *= np.linspace(1, 0, frame)
    level = METER.integrated_loudness(np.pad(y, (0, max(0, RATE//2-len(y)))))
    y *= 10**((-17-level)/20)
    # Limiteur progressif sur les crêtes seules.
    peak = np.abs(y)
    mask = peak > .69
    y[mask] = np.sign(y[mask]) * (.69 + .14*np.tanh((peak[mask]-.69)/.14))
    return y


def main():
    phrases = json.loads(subprocess.check_output(['node', str(ROOT/'outils/phrases.mjs')], encoding='utf-8'))
    out = Path(os.getenv('DEST_VOIX', ROOT/'voix'))
    out.mkdir(exist_ok=True, parents=True)
    model = TTS(model='supertonic-3', model_dir=os.getenv('MODELE_TTS'), intra_op_num_threads=4)
    style = model.get_voice_style(voice_name='F4')
    subset = set(sys.argv[1:])
    unknown = subset.difference(key for key, _ in phrases)
    if unknown:
        sys.exit(f'Identifiants inconnus : {sorted(unknown)}')
    for i, (key, phrase) in enumerate(phrases):
        path = out / (key+'.mp3')
        if (subset and key not in subset) or (not subset and path.exists()):
            continue
        s = oral(key, phrase)
        accueil = s.startswith('Bonjour') or key == 'qwws9c'
        speed = 1.01 if accueil else (1.10 if s.startswith('Dans ') else 1.07)
        seed = {'13vdeye': 12, '1tnsey9': 12, '1qan960': 87, 'dn8a4n': 87, 'vf2c0w': 87}.get(key, 42)
        np.random.seed(int(os.getenv('GRAINE', seed)))
        x, _ = model.synthesize(s, voice_style=style, lang='fr', speed=speed,
                                total_steps=16 if accueil else 12, silence_duration=.24)
        y = master(x.squeeze(), model.sample_rate)
        tmp = path.with_suffix('.tmp.mp3')
        enc = lameenc.Encoder()
        enc.set_in_sample_rate(RATE)
        enc.set_channels(1)
        enc.set_bit_rate(56)
        enc.set_quality(2)
        tmp.write_bytes(enc.encode((y*32767).astype('<i2').tobytes()) + enc.flush())
        tmp.replace(path)
        print(i, key, round(len(y)/RATE, 2), s, flush=True)


if __name__ == '__main__':
    main()
