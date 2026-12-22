# Copilote R12

Application web d’entraînement au Terratrip 303 PLUS et au roadbook, pour préparer le Bab el Raid en Renault 12. Elle fonctionne sur PC et Android, s’installe comme une application et marche **hors connexion** après le premier chargement. Pas de compte : la progression reste dans le navigateur de l’appareil. Au premier chargement, l’app et ses images (environ 2 Mo) sont enregistrées d’un coup ; les phrases de la voix se complètent ensuite à chaque ouverture tant qu’il en manque, et la page Aide indique où elles en sont. En attendant, la voix de l’appareil les remplace.

> Outil d’entraînement **à l’arrêt**. L’usage d’un téléphone, d’un GPS ou d’un autre équipement pendant le raid dépend du règlement de ton édition.

## Lancer sur le PC (Windows)

Il faut **Node.js** (déjà installé sur ce PC).

1. Double-clique sur **`Lancer Copilote R12.cmd`**.
2. Le navigateur s’ouvre sur `http://localhost:8303`.
3. Pour arrêter : ferme la fenêtre noire, ou fais Ctrl+C dedans.

En ligne de commande, depuis ce dossier :

```powershell
npm start
```

**Installer l’app** : dans Chrome ou Edge, clique sur l’icône « Installer » de la barre d’adresse (ou menu ⋮ → « Installer Copilote R12 »). Une fois chargée, elle marche même sans le serveur et sans Internet.

## Utiliser sur Android

Un téléphone n’installe une application web que si elle est servie en **https**. Deux solutions :

1. **GitHub Pages** (recommandé) : le dépôt publie l’app tout seul à chaque modification de la branche `main` (workflow `.github/workflows/pages.yml`, sans `tests/`, `tools/` ni le serveur local). À faire une seule fois : sur GitHub, **Settings → Pages → Source : « GitHub Actions »**. L’adresse est alors `https://<compte>.github.io/<dépôt>/`. Ouvre-la une fois dans Chrome sur le téléphone, puis menu ⋮ → **« Ajouter à l’écran d’accueil »** / **« Installer l’application »**. Ensuite, elle marche hors connexion. Netlify Drop ou Cloudflare Pages marchent aussi : dépose les mêmes fichiers.
2. **Sur le même Wi-Fi que le PC, pour un essai rapide** : lance le serveur ouvert au réseau local (`$env:HOST='0.0.0.0'; node serveur.mjs` dans PowerShell), puis ouvre `http://IP-du-PC:8303` sur le téléphone. En http, Chrome n’active ni l’installation ni le mode hors connexion.

## Contenu

| Rubrique | Ce que tu y fais |
|---|---|
| **Mode simple** (par défaut) | Pensé pour quelqu’un qui découvre : l’accueil montre la prochaine étape en grand avec un seul bouton, puis les 9 étapes dans l’ordre (fait / à faire / ensuite). Menus réduits à Accueil, Leçons, Parcours et Aide ; les autres pages restent dans « Autres outils ». Avant un parcours : un bouton « Démarrer l’exercice » (solo, guidé), les réglages sont repliés. Bloc **Affichage** (accueil et Aide) : taille du texte Normal / Grand / Très grand et choix Simple / Complet. Bouton « Aa » en haut pour changer la taille du texte d’un clic. |
| **Leçons** (13) | Une manipulation à la fois, 3 à 8 min : quand l’utiliser → démonstration → à toi → résultat attendu → effet d’un mauvais appui. Afficheur à 7 segments comme le vrai (chiffres fantômes visibles). Étapes cliquables, « Recommencer l’étape », indices en trois niveaux (une piste, la solution, « Montre-moi » rejoué sur l’appareil), aide proposée après trois erreurs. Banc de roulage et « mémoire interne ». |
| **Séance du jour** | Révisions espacées des 22 gestes : consigne courte, sans aide, chronométrée. Un geste réussi revient à J+1, J+3, J+7, J+15, J+30 ; un geste raté revient vite. Les erreurs des parcours y ajoutent les gestes concernés. |
| **Prêt pour le départ** | Indicateur sur l’accueil : leçons, gestes solides, parcours réussis en examen, contrôles faits sur la R12. |
| **Sur la R12** | Les contrôles à faire sur la vraie voiture (interrupteur, essai d’affichage, C1/C2, sonde, base de 1 km, heure, télécommande) et le calcul du numéro d’étalonnage. |
| **Parcours** (4) | Premiers kilomètres · Étalonnage · Erreur de piste · Étape complète. Mode **Solo** ou **Équipage**, aide **Guidé** ou **Examen**, temps ×1/×2/×4. **Vue de route** derrière la R12 : montagnes photographiées, sol et piste en perspective exacte, repères avec leur nom, et en mode Guidé des flèches posées sur la bonne piste. Ou **vue carte** (touche **V**). **Heure du jour** : jour, coucher de soleil ou nuit, bouton ou touche **H**. En haut, la consigne du moment en grand, lue par la voix. Planche de bord avec compteur à aiguille et montre analogique, porte-roadbook en alu, **plein écran** (bouton ou touche **F**). |
| **Voix qui guide** | Une voix enregistrée lit les leçons bloc par bloc (la phrase lue est surlignée, la touche citée s’allume), annonce les cases et les directions sur la piste, et propose de l’aide si tu restes bloqué. Bouton « Voix » en haut pour la couper, « Écouter » pour relire ; vitesse et choix de la voix dans « Voix et affichage ». |
| **Bravette** | La coach, un petit soleil toujours visible. Elle vole vers la touche ou le texte qu’elle explique, sans jamais les cacher, puis revient à sa place. Touche-la pour lui poser une question : elle répond à une cinquantaine de questions sur le Terratrip, le roadbook, les pannes, le rôle du copilote et le Bab el Raid. Réponses préparées et vérifiées, hors connexion, sans intelligence artificielle en ligne : si elle ne sait pas, elle le dit |
| **Sons** | Clic des touches, bip « Erreur » du Terratrip, réussite / erreur, moteur de la R12 et graviers dans le simulateur. Tout est synthétisé, sans fichier. Bouton haut-parleur en haut à droite pour couper le son. |
| **Débriefing** | Points de contrôle, écarts de temps, erreurs de navigation et de manipulation, courbe de l’écart du Terratrip à chaque case (dérive ou écart ponctuel), déroulé dans l’ordre, **rejeu depuis la case où tu as décroché**, et « À retravailler » : chaque erreur renvoie à l’exercice qui l’entraîne. |
| **Mon Terratrip** | Identification du modèle, sondes, télécommande, numéros d’étalonnage C1/C2, rôles, et tableau des fonctions confirmées par le mode d’emploi. |
| **Fiches** | Quatre pages A4 à imprimer, ensemble ou une par une : « Les 12 touches », « Les gestes », « En cas de problème », « Avant le départ » (reprend « Mon Terratrip »). |
| **Historique** | Exercices et leçons terminées, stockés sur l’appareil. |

## Commandes clavier du simulateur

- **Voiture** : ↑/W consigne +5 km/h · ↓/S −5 · Espace : arrêt · ←/→ (A/D) : choisir la branche · U : demi-tour (< 10 km/h)
- **Roadbook** : N / Page↓ case suivante · B / Page↑ case précédente
- **Terratrip (solo)** : touches 1…0 = touches 1…0 de l’appareil (FRZ, CAL, TSD, CAL SET, DIS, DIS SET, TIME, TIME SET, ±, PROBE) · Entrée = CLR du bas · Suppr = CLR du haut · I = interrupteur marche/arrêt
- **Équipage** : le pilote conduit au clavier et confirme les annonces avec Entrée ou C. Le copilote utilise la souris ou le toucher. R = télécommande, partiel à zéro (si déclarée).
- P / Échap : pause

## Vérifications faites avant livraison

Tests automatiques (`npm test`, Node.js 22 ou plus récent, 57 tests, tous réussis, relancés par GitHub à chaque modification) :
- pédagogie : chaque « Montre-moi » réussit vraiment son exercice, parasites, révisions espacées, séance du jour, liens du débriefing, calculs d’étalonnage ;
- leçons : chaque exercice peut s’ouvrir directement et se refaire après une erreur (CLR trop tôt, FRZ ou ± de trop, PROBE maintenu, TOP raté) ;
- banc de roulage des leçons : il repart de zéro à chaque étape et roule jusqu’à son arrêt automatique, même après une démonstration ;
- le CLR du bas remet le partiel à zéro sans toucher au total ;
- le CLR du haut ne fait rien en appui court et efface le total après 3 s ;
- FRZ affiche « F », fige l’affichage, le comptage interne continue et le partiel repart de zéro ;
- ±, PROBE (P1 → OFF → P2) et la touche 0 maintenue 3 s qui remet tout à zéro ;
- écrans DIS, TIME, TSD 1 à 4, saisie DIS SET et correction avec le CLR du haut ;
- CAL / CAL SET : affichage 3 s, choix C1/C2, refus d’un numéro inférieur à 100 ;
- méthode 0100 : 1 km donne le numéro à lire sur le partiel ;
- chrono (départ, figé, direct, zéro), TIME SET et refus d’une heure invalide ;
- interrupteur : éteint, rien n’est compté, la mémoire est gardée ;
- une mauvaise direction allonge la distance et le temps, et le recalage DIS SET remet le Terratrip d’aplomb ;
- le scénario « Erreur de piste » force l’erreur et le rejeu repart du bon repère ;
- avance et retard ont le bon signe (trop lent → retard, écart positif) ;
- le scénario « Étalonnage » se corrige par la méthode 0100, et le recalage qui suit est contrôlé ;
- la dérive d’étalonnage grandit avec la distance.
- affichage : mode simple et texte « Grand » au premier lancement, taille du texte bornée de 1 à 3, choix enregistrés.

Dans le navigateur, sur PC (1024×768) et sur un écran de téléphone (375×812) : parcours débutant de bout en bout jusqu’au débriefing, rejeu depuis une case, leçon validée au clavier, écran de régularité, puis **rechargement serveur arrêté** (l’app et l’historique restent disponibles et un parcours se lance hors connexion).

## Fichiers

- `index.html`, `css/`, `js/`, `icons/`, `manifest.webmanifest`, `sw.js` : l’application
- `serveur.mjs`, `Lancer Copilote R12.cmd` : serveur local sans dépendance
- `FONCTIONS-CONFIRMEES.md` : fonctions du 303 PLUS d’après son mode d’emploi, et hypothèses de simulation
- `tests/` : tests de logique (`npm test`)
- `tools/make-icons.mjs` : génération des icônes
- `js/voice.js`, `js/voix.js`, `js/paroles.js`, `js/guide.js` : la voix, la liste des phrases enregistrées, les textes et le copilote de piste
- `js/faq.js` (questions et réponses, à relire avant tout changement), `js/questions.js` (le panneau), `js/soleil.js` (le dessin de Bravette), `js/vol.js` (ses déplacements)
- `voix/` : les phrases enregistrées. Après un changement de texte : `python3 outils/voix.py` (mode d’emploi en tête du fichier) ; un test signale les phrases qui manquent
- `outils/` : relevé des phrases et enregistrement de la voix
- `css/theme.css` : l’habillage « Nocturne »
- `img/` : photos fournies par l’équipage, recadrées, et la voiture détourée

## Licences

- Voix : créée de toutes pièces avec Qwen3-TTS (Alibaba Qwen, licence Apache 2.0) ; elle n'imite personne
- Route du simulateur (`img/piste/`) : panoramas, sols et pierres de Poly Haven, licence CC0 ; R12 et repères (arbres, village, panneaux…) fournis par Tristan
- Polices : Imbue, Bricolage Grotesque et Atkinson Hyperlegible Next, licence SIL OFL 1.1 (textes dans `fonts/`)
