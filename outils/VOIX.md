# Reprendre ou remplacer la voix

## Ce que Tristan veut
Une voix féminine, naturelle et fluide, de coach calme et rassurante, qui tutoie. Pas de ton robotique.
Les MP3 sont générés par IA avec [Supertonic 3](https://huggingface.co/Supertone/supertonic-3), voix F4 en français. Le modèle reste sur la machine de génération. Le téléphone lit les MP3 hors connexion. La [licence du modèle](https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE) encadre les usages des sorties. Les réglages signalent la synthèse vocale.

## Comment ça marche
- `js/paroles.js` et `outils/phrases.mjs` donnent tout ce que l'app peut dire.
- Chaque phrase est un fichier `voix/<nom>.mp3`. L'app ne parle jamais avec la voix de l'appareil, sauf si on la choisit dans les réglages.
- `js/voix.js` liste les fichiers présents. Une phrase absente reste écrite à l'écran, sans erreur.

## Liste des phrases
`node outils/phrases.mjs` écrit un JSON : `[["nom", "texte à dire"], …]` (810 phrases, environ 40 000 caractères).
Le nom est calculé à partir du texte : si le texte change, le nom change aussi. Ne pas renommer les fichiers.
Le texte sert de clé. Dans `outils/copilote.py`, la fonction `oral` prépare la prononciation et le dictionnaire `REPLIQUES` contient les reformulations orales. Si une consigne change, mettre à jour sa clé et sa formulation dans ce dictionnaire. Tester tout particulièrement les touches, les directions et les séries de chiffres.

## Générer la voix actuelle
Depuis la racine du dépôt avec Node et un environnement Python 3.12 isolé, installer les dépendances puis lancer la génération.

```sh
python -m pip install supertonic==1.3.1 num2words==0.5.14 scipy numpy pyloudnorm==0.2.0 lameenc==1.9.0
python outils/copilote.py
python outils/voix.py index
npm test
```

Le premier lancement télécharge le modèle. La variable `MODELE_TTS` permet d’indiquer un dossier local. Sans arguments, le script complète les fichiers absents. Pour refaire un enregistrement existant, passer son identifiant, par exemple `python outils/copilote.py siz867`. Utiliser `DEST_VOIX` pour faire des essais dans un autre dossier. La graine par défaut est 42. On peut changer `GRAINE` pour essayer une autre prise.

Les introductions ont un débit plus posé. Les annonces de distance s’enchaînent avec la direction sans pause supplémentaire. Chaque prise est filtrée, les blancs trop longs sont raccourcis et le niveau est ajusté avant encodage. Écouter les prises modifiées avant publication. Les tests vérifient le catalogue et sa taille. Une transcription automatique peut confondre deux chiffres ou ignorer une répétition.

## Format des fichiers
MP3 mono, 32 kHz, 56 kbit/s, volume autour de -17 LUFS, presque pas de silence au début (0,04 s) et à la fin (0,14 s).
Garder l'ensemble sous 20 Mo environ : tout est téléchargé sur le téléphone pour marcher hors connexion.

## Remplacer la voix
1. Préparer les nouvelles prises dans un dossier séparé et vérifier leur contenu avant de les copier dans `voix/` sous les mêmes noms. Une seule voix pour toute l'app.
2. `python3 outils/voix.py index` : met à jour `js/voix.js` et supprime les fichiers en trop (demande Python et Node, rien d'autre).
3. Dans `sw.js`, incrémenter à la fois `VOICE` et `VERSION` pour que les téléphones récupèrent les nouveaux fichiers.
4. `npm test` : un test liste les phrases qui manquent.
5. Ouvrir une pull request. Une fusion sur `main` met l'app en ligne aussitôt.

Ne jamais mettre de clé d'API dans le dépôt : il est publié. Utiliser une voix dont la licence permet cet usage.

## Ancienne voix
La commande `python outils/voix.py` sans l’argument `index` utilise par défaut la précédente voix Qwen3-TTS, créée avec `outils/modele.wav`. Pour conserver le même timbre dans toute l’application, utiliser `copilote.py` pour les nouveaux MP3.
