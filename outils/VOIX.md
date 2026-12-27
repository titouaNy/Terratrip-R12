# Voix de Copilote R12

La voix féminine d’origine tutoie le copilote et donne des consignes calmes. Elle a été créée par synthèse vocale avec [Qwen3-TTS](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base). Les fichiers `outils/modele.wav` et `outils/modele.txt` fournissent la voix de référence et sa transcription. Le téléphone lit les MP3 hors connexion. Le modèle reste sur la machine de génération.

La restauration reprend 383 MP3 d’origine du commit `5c3f1d0`. Les 427 autres ont été produits avec le même modèle et la même référence, en français, avec `faster-qwen3-tts==0.5.4`, `append_silence=False` et la graine 1. Une nouvelle synthèse peut varier légèrement.

## Ajouter des phrases

1. Vérifier les textes dans `js/paroles.js` et les écrans concernés. La commande `node outils/phrases.mjs` liste les paires `[identifiant, texte]`. L’identifiant dépend du texte. Conserver les noms calculés.
2. Installer Node, FFmpeg et les dépendances Python dans un environnement isolé. Laisser la variable `VOIX` non définie pour utiliser la référence d’origine.
3. Depuis la racine du dépôt, lancer les commandes suivantes.

```sh
python -m pip install qwen-tts faster-whisper num2words scipy
python outils/voix.py
python outils/voix.py index
npm test
```

Le générateur CPU télécharge les modèles au premier lancement et complète les enregistrements manquants. Il compare plusieurs prises par transcription si nécessaire. Vérifier à l’oreille les nouvelles consignes, surtout les touches, les séries de chiffres et les directions. Le script alternatif `outils/copilote.py` produit une autre voix (Supertonic F4). Pour un essai, définir `DEST_VOIX` vers un dossier séparé avant de l’utiliser.

## Préparer la publication

- Garder la banque sous 25 Mo. Les MP3 mono à 32 kHz utilisent 56 kbit/s pour les originaux 48 kbit/s pour les prises suivantes et 40 kbit/s pour celles du 27/12/2026 (leçons pour débuter). La cible de volume est de −17 LUFS.
- La commande `python outils/voix.py index` nécessite seulement Python et Node. Elle régénère `js/voix.js` et supprime les MP3 qui ne figurent plus dans la liste des phrases.
- Incrémenter `VOICE` et `VERSION` dans `sw.js` lors du remplacement des enregistrements, même si les noms restent identiques. Vérifier la mise à jour en ligne puis la lecture hors connexion.
- Lancer `npm test` avant de fusionner la demande de modification sur `main`. GitHub Pages publie ensuite l’application.

## Vérifier les transitions

Pendant une annonce, passer rapidement plusieurs étapes. Le lecteur termine le morceau audible, ignore les étapes dépassées et lit la dernière étape choisie. Les démonstrations attendent la fin de chaque annonce. L’arrêt manuel, la mise en sourdine, la mise en arrière-plan et les consignes urgentes peuvent interrompre immédiatement la lecture. Les tests de transition sont dans `tests/playback.test.mjs`.
