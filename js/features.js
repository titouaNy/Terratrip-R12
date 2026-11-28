// Fonctions du Terratrip 303 PLUS d'après son mode d'emploi, et statut dans le simulateur.
// statut : 'manuel' = décrit par le mode d'emploi et simulé ; 'accessoire' = décrit, dépend d'un accessoire ;
// 'hypothese' = détail non précisé, choix de simulation ; 'non-simule' = décrit mais non reproduit.
// Les références renvoient aux rubriques du mode d'emploi (il n'a pas de paragraphes numérotés).
export const FEATURES = [
  ['Allumer / éteindre', 'Interrupteur de l’électronique : d’après le mode d’emploi, sur la partie supérieure droite du boîtier (en haut = arrêt, en bas = marche). Pas de touche marche/arrêt. Sur ta voiture : à localiser (caché par l’encastrement ou interrupteur ajouté au montage)', 'Interrupteur général', 'manuel'],
  ['Mémoire', 'À l’allumage, reprend l’affichage d’avant ; garde l’heure, le chrono, le total et le partiel', 'Fonctionnement', 'manuel'],
  ['Tout remettre à zéro', 'Touche « 0 » (PROBE) maintenue 3 s : heure, chrono, total et partiel à zéro', 'Fonctionnement', 'manuel'],
  ['Écran distance', 'DIS : total en haut, partiel en bas', 'Section distance', 'manuel'],
  ['Effacer le partiel', 'CLR du bas : immédiat', 'Section distance', 'manuel'],
  ['Effacer le total', 'CLR du haut maintenu 3 s', 'Section distance', 'manuel'],
  ['Gel (FRZ)', '« F » à gauche du total, les deux distances figées ; en interne le total continue et le partiel repart de zéro ; FRZ à nouveau : reprise. La moyenne est aussi remise à zéro', 'Section distance, section TSD', 'manuel'],
  ['Comptage inverse', '± : alterne comptage croissant / décroissant ; signe « - » à gauche du total', 'Section distance', 'manuel'],
  ['Régler le total', 'DIS SET : le total affiche 0,00, jusqu’à 5 chiffres, CLR du bas pour valider ; CLR du haut pour recommencer', 'Section distance', 'manuel'],
  ['Sonde', 'PROBE : sonde 1 → sondes coupées → sonde 2 (si installée) ; l’écran indique la sonde', 'Section distance', 'manuel'],
  ['Voir l’étalonnage', 'CAL : numéro en service pendant 3 s ; CAL à nouveau dans les 3 s : l’autre numéro. Le numéro resté affiché 3 s sans appui devient celui utilisé', 'Étalonnage', 'manuel'],
  ['Changer un numéro', 'CAL (1 ou 2 fois), CAL SET, numéro, CLR du bas ; CLR du haut = retour au numéro d’origine ; moins de 100 : « Erreur » et bip', 'Étalonnage', 'manuel'],
  ['Méthode d’étalonnage', 'Numéro 0100, partiel à zéro, rouler 1 km exact : le partiel lu (ex. 22,84) donne le numéro (2284)', 'Valeur d’étalonnage', 'manuel'],
  ['Heure et chrono', 'TIME : heure en haut (23:59:59), chrono en bas (59:59). CLR du bas : départ, puis chrono figé à l’écran / en direct (il continue en interne) ; 3 s : zéro', 'Section heure', 'manuel'],
  ['Régler l’heure', 'TIME SET : jusqu’à 4 chiffres (HHMM), CLR du bas démarre l’heure ; heure invalide : « Erreur » ; CLR du haut : retour à l’heure d’avant', 'Section heure', 'manuel'],
  ['TSD 1', 'Chrono (commandé par le CLR du haut) + partiel (CLR du bas)', 'Section TSD', 'manuel'],
  ['TSD 2', 'Heure + partiel', 'Section TSD', 'manuel'],
  ['TSD 3', 'Total + vitesse', 'Section TSD', 'manuel'],
  ['TSD 4', 'Vitesse moyenne + partiel ; moyenne remise à zéro par FRZ ou par la remise à zéro du chrono', 'Section TSD', 'manuel'],
  ['Passer au TSD suivant', 'TSD maintenu 3 s : 1 → 2 → 3 → 4 → 1', 'Section TSD', 'manuel'],
  ['Essai d’affichage', 'DIS puis ± maintenu 3 s ; n’importe quelle touche pour sortir', 'Essai d’affichage', 'manuel'],
  ['Télécommande au pied T008', 'Partiel à zéro', 'Notes : télécommande (RZU)', 'accessoire'],
  ['Télécommande à main T010', 'Total ou partiel à zéro, séparément', 'Mode d’emploi Terratrip 2 (même document)', 'accessoire'],
  ['Unités', 'Pas de réglage : km ou miles selon le numéro d’étalonnage (impulsions par km ou par mile)', 'Valeur d’étalonnage', 'manuel'],
  ['Éclairage de nuit', 'Ampoules 14 V', 'Notes : afficheurs', 'non-simule'],
  ['Touche TSD appui court', 'Le mode d’emploi dit « appuyer pour passer en mode TSD » : on revient sur le dernier TSD utilisé (TSD 1 au départ)', '—', 'hypothese'],
  ['CLR du haut sur TSD 2', '« Comme TSD 1 » : il commande toujours le chrono, même s’il n’est pas affiché', 'Section TSD', 'hypothese'],
  ['CLR sur TSD 3', 'Haut maintenu 3 s : efface le total affiché ; bas : partiel à zéro (non affiché)', '—', 'hypothese'],
  ['CAL SET sans CAL', 'Modifie le numéro en service', '—', 'hypothese'],
  ['Saisie des chiffres', 'Les chiffres entrent par la droite (0,0,3,5,2 → 3,52)', '—', 'hypothese'],
  ['Abandon d’une saisie', 'DIS SET : CLR du haut recommence ; DIS, TIME ou TSD abandonnent la saisie', '—', 'hypothese'],
  ['+/− : compteurs concernés', 'Total et partiel suivent le sens de comptage', 'Section distance', 'hypothese'],
  ['Chrono au-delà de 59:59', 'Repart de 00:00', 'Section heure', 'hypothese'],
  ['Calcul de la moyenne', 'Distance comptée ÷ temps depuis la remise à zéro', '—', 'hypothese'],
  ['Écran', 'Disposition et petits libellés (TOTAL, PARTIEL…) recréés pour apprendre : ce n’est pas une copie de l’écran réel', '—', 'hypothese'],
  ['Coupure d’alimentation', 'Valeurs conservées, aucun comptage pendant la coupure (le mode d’emploi : « pas de batterie interne »)', 'Fonctionnement', 'hypothese'],
];

export const STATUS_LABEL = { manuel: 'Mode d’emploi', accessoire: 'Mode d’emploi + accessoire', hypothese: 'Hypothèse de simulation', 'non-simule': 'Non simulé' };
