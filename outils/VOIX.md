# Reprendre ou remplacer la voix

## Ce que Tristan veut
Une voix féminine, naturelle et fluide, de coach calme et rassurante, qui tutoie. Pas de ton robotique.
La voix actuelle (« voix 2 ») a été créée de toutes pièces avec Qwen3-TTS ; son modèle est `outils/modele.wav`.

## Comment ça marche
- `js/paroles.js` et `outils/phrases.mjs` donnent tout ce que l'app peut dire.
- Chaque phrase est un fichier `voix/<nom>.mp3`. L'app ne parle jamais avec la voix de l'appareil, sauf si on la choisit dans les réglages.
- `js/voix.js` liste les fichiers présents. Une phrase absente reste écrite à l'écran, sans erreur.

## Liste des phrases
`node outils/phrases.mjs` écrit un JSON : `[["nom", "texte à dire"], …]` (810 phrases, environ 40 000 caractères).
Le nom est calculé à partir du texte : si le texte change, le nom change aussi. Ne pas renommer les fichiers.
Le texte est déjà préparé pour l'oreille : « C L R » s'épelle, « Taïme sète » se dit comme « time set » en anglais.

## Format des fichiers
MP3 mono, 32 kHz, 56 kbit/s, volume autour de -17 LUFS, presque pas de silence au début (0,04 s) et à la fin (0,14 s).
Garder l'ensemble sous 20 Mo environ : tout est téléchargé sur le téléphone pour marcher hors connexion.

## Remplacer la voix
1. Vider `voix/` et y mettre les nouveaux fichiers, avec les mêmes noms. Une seule voix pour toute l'app.
2. `python3 outils/voix.py index` : met à jour `js/voix.js` et supprime les fichiers en trop (demande Python et Node, rien d'autre).
3. Dans `sw.js`, changer le nom du cache `VOICE` (`cr12-voix-1` devient `cr12-voix-2`), sinon les téléphones gardent l'ancienne voix, et augmenter `VERSION`.
4. `npm test` : un test liste les phrases qui manquent.
5. Ouvrir une pull request. Une fusion sur `main` met l'app en ligne aussitôt.

Ne jamais mettre de clé d'API dans le dépôt : il est publié. Utiliser une voix dont la licence permet cet usage.

## Enregistrer avec l'outil actuel
`python3 outils/voix.py` enregistre seulement ce qui manque, puis réécoute chaque phrase par reconnaissance vocale. L'installation est décrite en tête du fichier.
