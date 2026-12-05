# Copilote R12

Application web d’entraînement au Terratrip 303 PLUS et au roadbook, pour préparer le Bab el Raid en Renault 12. Elle fonctionne sur PC et Android, s’installe comme une application et marche **hors connexion** après le premier chargement. Pas de compte : la progression reste dans le navigateur de l’appareil. Au premier chargement, l’app elle-même (environ 3 Mo) est enregistrée d’un coup ; les ciels et modèles 3D (environ 45 Mo) se complètent ensuite à chaque ouverture tant qu’il en manque, et la page Aide indique où en est la vue 3D.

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
| **Parcours** (4) | Premiers kilomètres · Étalonnage · Erreur de piste · Étape complète. Mode **Solo** ou **Équipage**, aide **Guidé** ou **Examen**, temps ×1/×2/×4. **Vue 3D** (WebGL, Three.js) : **intérieure** depuis la place du copilote (capot, planche de bord, Terratrip qui affiche les vraies valeurs) ou **extérieure** derrière la R12 break modélisée d’après le plan coté ; **ciels photographiés en HDR** (jour, coucher, nuit étoilée avec la Voie lactée), sable et pistes en textures réalistes, buissons et rochers en vrais modèles 3D, halo lumineux et étalonnage des couleurs, dunes en relief, soleil et ombres, repères en 3D avec leur nom, flèches au-dessus des embranchements, mini-carte. Ou **vue carte**. Bouton en bas à gauche ou touche **V**. **Heure du jour** : jour, coucher de soleil ou nuit (phares et rampe LED qui éclairent la piste, ciel étoilé), bouton ou touche **H**. Habitacle : arceau, pilote au volant, porte-roadbook alu qui affiche la case en cours et la suivante, main qui appuie sur le Terratrip. Planche de bord avec compteur à aiguille et montre analogique, porte-roadbook en alu, **plein écran** (bouton ou touche **F**). |
| **Sons** | Clic des touches, bip « Erreur » du Terratrip, réussite / erreur, moteur de la R12 et graviers dans le simulateur. Tout est synthétisé, sans fichier. Bouton haut-parleur en haut à droite pour couper le son. |
| **Débriefing** | Points de contrôle, écarts de temps, erreurs de navigation et de manipulation, courbe de l’écart du Terratrip à chaque case (dérive ou écart ponctuel), déroulé dans l’ordre, **rejeu depuis la case où tu as décroché**, et « À retravailler » : chaque erreur renvoie à l’exercice qui l’entraîne. |
| **Mon Terratrip** | Identification du modèle, sondes, télécommande, numéros d’étalonnage C1/C2, rôles, et tableau des fonctions confirmées par le mode d’emploi. |
| **Fiches** | « Avant le départ » (une page A4) et mémo « écart de distance / mauvaise piste / compteur indisponible ». Boutons d’impression. |
| **Historique** | Exercices et leçons terminées, stockés sur l’appareil. |

## Commandes clavier du simulateur

- **Voiture** : ↑/W consigne +5 km/h · ↓/S −5 · Espace : arrêt · ←/→ (A/D) : choisir la branche · U : demi-tour (< 10 km/h)
- **Roadbook** : N / Page↓ case suivante · B / Page↑ case précédente
- **Terratrip (solo)** : touches 1…0 = touches 1…0 de l’appareil (FRZ, CAL, TSD, CAL SET, DIS, DIS SET, TIME, TIME SET, ±, PROBE) · Entrée = CLR du bas · Suppr = CLR du haut · I = interrupteur marche/arrêt
- **Équipage** : le pilote conduit au clavier et confirme les annonces avec Entrée ou C. Le copilote utilise la souris ou le toucher. R = télécommande, partiel à zéro (si déclarée).
- P / Échap : pause

## Vérifications faites avant livraison

Tests automatiques (`npm test`, Node.js 22 ou plus récent, 48 tests, tous réussis, relancés par GitHub à chaque modification) :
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
- `vendor/three/` : Three.js 0.187 et ses modules (chargeurs, post-traitement, ciel, simplification), licence MIT, voir `vendor/three/LICENSE`
- `assets/3d/` : ciels HDR, textures de sable, végétation et rochers de Poly Haven (CC0, voir `assets/3d/CREDITS.md`), environ 45 Mo
