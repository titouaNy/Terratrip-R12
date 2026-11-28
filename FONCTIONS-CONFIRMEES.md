# Fonctions confirmées : Terratrip 303 PLUS

## Identification

| | |
|---|---|
| **Modèle** | Terratrip **303 PLUS** (ancienne génération, avant le GeoTrip) |
| **Ce que montre ta photo** | Appareil monté dans la R12. Façade « Terratrip 303 plus – RALLY COMPUTER ». 12 touches : FRZ/1, CAL/2, TSD/3, CAL SET/4, DIS/5, DIS SET/6, TIME/7, TIME SET/8, +/-/9, PROBE/0, CLR (en haut), CLR ENTER (en bas). Écran à cadre rouge. |
| **Mode d’emploi de référence** | « Tripmeters – Fitting and Operating Instructions », rubrique « Terratrip 202 PLUS et 303 PLUS », en anglais et en français. Sur terratrip.com, page Manuels, dans les modèles arrêtés (fichiers « Discontinued-English.pdf » et « Discontinued-FRENCH.PDF »). |
| **Pourquoi le 303 PLUS** | Les 12 touches de la photo sont exactement celles que décrit ce mode d’emploi. Le 202 PLUS n’a que distance et vitesse (touche SPD), sans TIME ni TSD. |
| **Ce qui reste à vérifier sur la voiture** | Type de sonde (de roue ou sur le câble de compteur), présence d’une seconde sonde, télécommande au pied (T008) ou à main (T010), numéros d’étalonnage C1 et C2. Ces points sont à renseigner dans « Mon Terratrip ». |

Ce mode d’emploi n’a pas de paragraphes numérotés. Les références ci-dessous citent donc ses rubriques.

## Fonctions décrites par le mode d’emploi et simulées

| Fonction | Manipulation | Rubrique |
|---|---|---|
| Allumer / éteindre | Interrupteur de l’électronique, « sur la partie supérieure droite de l’ensemble » : en haut = arrêt, en bas = marche. Pas de touche marche/arrêt. **Sur ta R12, il n’est pas visible en haut à droite** : il est peut-être caché par le panneau d’encastrement, ou l’appareil est allumé par un interrupteur ajouté au montage | Interrupteur général |
| Mémoire | À l’allumage, l’appareil reprend son affichage et garde l’heure, le chrono, le total et le partiel | Fonctionnement |
| Tout remettre à zéro | Touche « 0 » (PROBE) maintenue 3 s : heure, chrono, total et partiel à zéro | Fonctionnement |
| Écran distance | DIS : total en haut, partiel en bas | Section distance |
| Effacer le partiel | CLR du bas : immédiat | Section distance |
| Effacer le total | CLR du haut maintenu 3 s | Section distance |
| Gel (FRZ) | « F » à gauche du total, les deux distances figées. En interne, le total continue et le partiel repart de zéro. FRZ à nouveau : reprise | Section distance |
| Comptage inverse | ± : alterne comptage croissant / décroissant, avec un « - » à gauche du total | Section distance |
| Régler le total | DIS SET : le total affiche 0,00, jusqu’à 5 chiffres, CLR du bas pour valider. CLR du haut pour recommencer | Section distance |
| Sonde | PROBE : sonde 1 → sondes coupées → sonde 2 (si installée). L’écran indique la sonde | Section distance |
| Voir l’étalonnage | CAL : numéro en service pendant 3 s. CAL à nouveau dans les 3 s : l’autre numéro. Celui qui reste affiché 3 s sans appui devient le numéro utilisé | Étalonnage |
| Changer un numéro | CAL (1 ou 2 fois), CAL SET, numéro, CLR du bas. CLR du haut : retour au numéro d’origine. Moins de 100 : « Erreur » et bip | Étalonnage |
| Méthode d’étalonnage | Numéro 0100, partiel à zéro, rouler 1 km exact : le partiel lu (ex. 22,84) donne le numéro (2284) | Valeur d’étalonnage |
| Unités | Pas de réglage : km ou miles selon le numéro (impulsions par km ou par mile) | Valeur d’étalonnage |
| Heure et chrono | TIME : heure en haut (jusqu’à 23:59:59), chrono en bas (jusqu’à 59:59). CLR du bas : départ. Les appuis suivants figent le chrono à l’écran (il continue en interne) ou le remettent en direct. Maintenu 3 s : zéro | Section heure |
| Régler l’heure | TIME SET : jusqu’à 4 chiffres (HHMM), CLR du bas démarre l’heure. Heure invalide : « Erreur ». CLR du haut : retour à l’heure d’avant | Section heure |
| TSD 1 | Chrono (commandé par le CLR du haut) + partiel (CLR du bas) | Section TSD |
| TSD 2 | Heure + partiel | Section TSD |
| TSD 3 | Total + vitesse | Section TSD |
| TSD 4 | Vitesse moyenne + partiel. La moyenne repart de zéro avec FRZ ou avec la remise à zéro du chrono | Section TSD |
| Passer au TSD suivant | TSD maintenu 3 s : 1 → 2 → 3 → 4 → 1 | Section TSD |
| Essai d’affichage | DIS, puis ± maintenu 3 s. N’importe quelle touche pour sortir | Essai d’affichage |
| Parasites | Chiffres qui comptent à l’arrêt ou qui se figent : couper l’appareil 5 à 10 s à l’interrupteur. Dans les fiches, pas dans le simulateur | Notes |

## Fonctions qui dépendent d’un accessoire

| Fonction | Accessoire | Source |
|---|---|---|
| Partiel à zéro au pied | Télécommande T008 | Notes (télécommande) et mode d’emploi Terratrip 2 du même document |
| Total ou partiel à zéro à la main | Télécommande T010 | Mode d’emploi Terratrip 2 du même document |
| Seconde sonde (secours) | Sonde 2 câblée | Section distance |

Le 303 PLUS n’a ni GPS, ni afficheur déporté avec vitesse cible (AVS), ni correction fine ▲▼, ni menu.

## Hypothèses de simulation (le mode d’emploi ne précise pas)

- **Touche TSD en appui bref** : retour au dernier écran TSD utilisé (TSD 1 au départ).
- **CLR du haut sur TSD 2** : comme sur TSD 1, il commande le chrono, même non affiché.
- **TSD 3** : le CLR du haut maintenu 3 s efface le total affiché. Le CLR du bas remet le partiel (non affiché) à zéro.
- **CAL SET sans CAL avant** : modifie le numéro en service.
- **Saisie des chiffres** : ils entrent par la droite (0,0,3,5,2 → 3,52).
- **Abandon d’une saisie** : pendant DIS SET, le CLR du haut recommence. DIS, TIME ou TSD abandonnent toute saisie.
- **±** : le total et le partiel suivent tous les deux le sens de comptage.
- **Chrono au-delà de 59:59** : repart de 00:00.
- **Moyenne** : distance comptée ÷ temps depuis la remise à zéro.
- **Écran** : disposition et petits libellés (TOTAL, PARTIEL…) recréés pour apprendre. Ce n’est pas une copie de l’écran réel.
- **Coupure d’alimentation** : les valeurs sont conservées et rien n’est compté pendant la coupure.

## Non simulé

Éclairage de nuit (ampoules 14 V).

## Bab el Raid : ce qui est vérifié

D’après babelraid.com, consulté le 26/11/2026 :
- rallye-raid de **régularité**, en deux roues motrices : « la vitesse n’est pas un critère de classement » ;
- navigation **au roadbook** : trouver les check-points dans le **temps idéal** fixé par l’organisation ;
- classement aux **points de pénalité** : le moins de points gagne.

Le site ne donne pas le règlement sportif : rien sur le GPS, le téléphone, le tripmaster, les limitations ni le barème. L’application utilise donc un **barème d’entraînement non officiel**, signalé partout. La Renault 12 n’est pas citée dans les exemples de véhicules acceptés : la liste n’est pas exhaustive, mais l’éligibilité est à confirmer auprès de l’organisation.
