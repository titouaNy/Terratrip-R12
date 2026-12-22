// Les questions qu'on pose à Bravette, et la recherche de la bonne réponse. Tout est dans l'app : rien à télécharger, rien d'envoyé.
// Chaque réponse vient du mode d'emploi du 303 PLUS (FONCTIONS-CONFIRMEES.md), des leçons ou de la fiche de secours.
// a : la réponse courte · etapes : ce qu'il faut faire, dans l'ordre · note : le piège à éviter
// dits : d'autres façons de poser la question · mots : le vocabulaire autour · lecon : [leçon, titre d'étape] · lien : [adresse, texte]
export const THEMES = [
  ['copilote', 'Ton rôle de copilote'], ['piste', 'Sur la piste'], ['touches', 'Les touches'], ['etalonnage', 'L’étalonnage'],
  ['temps', 'Heure, vitesse, moyenne'], ['panne', 'Ça ne marche pas'], ['raid', 'Le raid et l’app'],
];

export const FAQ = [
  // ---------------------------------------------------------------- le copilote : fiches de l'app et guide de participation 2025 (babelraid.com)
  { id: 'role', th: 'copilote', top: 1, q: 'C’est quoi, le rôle du copilote ?', dits: ['à quoi sert le copilote', 'je suis copilote', 'conseils de copilote'], mots: 'role copilote navigateur mission travail conseil',
    a: 'Tu guides la voiture. Tu lis la prochaine case, tu surveilles le partiel, et tu annonces la direction au pilote avant le croisement.', note: 'Une seule chose à la fois : la prochaine case. Le pilote s’occupe de la route.', lecon: ['total-partiel'], voir: ['annoncer', 'entre-deux', 'courage'] },
  { id: 'annoncer', th: 'copilote', top: 1, q: 'Comment j’annonce une case au pilote ?', dits: ['que dire au pilote', 'qu’est-ce que je dis au pilote', 'parler au pilote', 'comment communiquer avec le pilote'], mots: 'annoncer annonce pilote dire parler communiquer communication equipe phrase',
    a: 'En une phrase courte, toujours dans le même ordre : la distance, la direction, le repère. Par exemple : dans 200 m, à droite, après le muret.', etapes: ['Annonce assez tôt pour que le pilote ait le temps de ralentir.', 'Attends qu’il réponde « Compris ».', 'Redis la direction juste avant de tourner.'], numeros: false, lien: ['#/briefing/premiers-km', 'S’entraîner en équipage'], voir: ['role', 'doute', 'entre-deux'] },
  { id: 'entre-deux', th: 'copilote', q: 'Que faire entre deux cases ?', dits: ['pendant l’étape', 'pendant que ça roule'], mots: 'entre deux cases pendant etape rouler occuper surveiller',
    a: 'Dès qu’une case est passée, prépare la suivante.', etapes: ['Partiel à zéro, avec CLR du bas.', 'Lis la case suivante, et dis-la au pilote.', 'Surveille le partiel, puis lève les yeux pour chercher le repère.', 'De temps en temps, compare le total au roadbook.'], lecon: ['total-partiel'], voir: ['annoncer', 'partiel-zero', 'ecart'] },
  { id: 'avant-depart', th: 'copilote', top: 1, q: 'Que vérifier avant de partir ?', dits: ['avant le départ', 'préparer l’étape', 'check-list du départ'], mots: 'avant depart partir verifier preparer controle liste checklist etape matin',
    a: 'Prends cinq minutes au calme, voiture arrêtée.', etapes: ['L’écran est sur DIS, avec P1 affiché, sans F ni signe moins.', 'Le numéro d’étalonnage est le bon : vérifie-le avec CAL.', 'L’heure est réglée sur celle de l’organisation.', 'Le total et le partiel sont à zéro.', 'Tu as lu les premières cases, et le pilote les connaît.'], lien: ['#/fiches', 'Voir la fiche à imprimer'], voir: ['materiel', 'total-zero', 'heure'] },
  { id: 'materiel', th: 'copilote', q: 'Qu’est-ce que je garde à portée de main ?', dits: ['quoi emporter', 'le matériel du copilote', 'que prendre pour le raid'], mots: 'materiel emporter prendre apporter sac affaires stylo surligneur boussole eau equipement main',
    a: 'Des stylos, des surligneurs, un bloc-notes, une calculatrice, une montre et une boussole. Garde aussi ton téléphone chargé et de l’eau.', note: 'Le guide de participation de 2025 donne la liste complète, avec un jerrican de 10 litres d’eau. Vérifie celle de ton édition.', lien: ['#/fiches', 'Voir les fiches à imprimer'], voir: ['avant-depart', 'telephone'] },
  { id: 'doute', th: 'copilote', q: 'J’ai un doute. Je le dis au pilote ?', dits: ['je ne suis pas sûr', 'on n’est pas d’accord', 'on se dispute avec le pilote'], mots: 'doute hesite hesiter sur accord desaccord dispute pilote dire',
    a: 'Oui, tout de suite, et calmement. Un doute dit tôt, c’est souvent un détour évité. Si vous n’êtes pas d’accord, arrêtez-vous et regardez le roadbook ensemble.', lecon: ['recalage'], voir: ['case-introuvable', 'mauvaise-piste', 'faute'] },
  { id: 'faute', th: 'copilote', q: 'J’ai fait une erreur, et je m’en veux.', dits: ['j’ai fait une bêtise', 'c’est de ma faute', 'le pilote est fâché'], mots: 'erreur faute betise coupable fache enerve honte veux nul',
    a: 'Ça arrive aux meilleurs, et ça se rattrape presque toujours. Dis-le simplement au pilote, revenez au dernier repère sûr, et passez à la suite. Une bonne équipe, c’est une équipe qui se parle.', lecon: ['recalage'], voir: ['mauvaise-piste', 'courage', 'doute'] },
  { id: 'courage', th: 'copilote', top: 1, q: 'J’ai peur de ne pas y arriver.', dits: ['je stresse', 'c’est trop dur', 'je n’y arrive pas', 'je n’y arriverai jamais', 'encourage-moi', 'rassure-moi', 'je suis inquiet'], mots: 'peur stress stresse angoisse inquiet difficile dur arriver courage encourager rassurer confiance abandonner nul',
    a: 'C’est normal, et ça montre que tu prends ton rôle à cœur. Respire. Tu n’as pas tout le raid à gérer, seulement la prochaine case. Et si tu te trompes, tu sais quoi faire : revenir au dernier repère sûr. Je crois en toi.', lecon: ['prise-en-main'], voir: ['role', 'faute', 'commencer'] },
  { id: 'mal-au-coeur', th: 'copilote', q: 'J’ai mal au cœur quand je lis en roulant.', dits: ['mal de voiture', 'j’ai la nausée', 'envie de vomir'], mots: 'mal coeur voiture nausee vomir malade lire transports',
    a: 'Lis la case d’un coup d’œil, puis regarde loin devant. Ouvre un peu la fenêtre, et demande une pause si ça ne passe pas.', note: 'Si tu y es sensible, parles-en à ton pharmacien avant le départ.', lien: ['#/fiches', 'Voir les fiches'], voir: ['entre-deux', 'avant-depart'] },
  // ---------------------------------------------------------------- sur la piste
  { id: 'roadbook', th: 'piste', q: 'Comment se lit une case du roadbook ?', dits: ['c’est quoi un roadbook', 'c’est quoi une tulipe', 'comment lire le roadbook'], mots: 'roadbook case tulipe dessin fleche lire lecture comprendre',
    a: 'Une case te donne trois informations.', etapes: ['À gauche, deux distances. La grande se compte depuis le départ, la petite depuis la case d’avant.', 'Au milieu, le dessin du croisement, qu’on appelle la tulipe. Tu arrives par le point, tu repars par la flèche.', 'À droite, le repère à trouver et les consignes.'], numeros: false, lecon: ['total-partiel'], voir: ['total-partiel', 'partiel-zero'] },
  { id: 'partiel-zero', th: 'piste', top: 1, q: 'Quand est-ce que je remets le partiel à zéro ?', dits: ['quand remettre le partiel à zéro', 'à quel moment remettre à zéro', 'remettre à zéro à chaque case'], mots: 'raz remise zero partiel petit compteur case embranchement effacer reset moment',
    a: 'À chaque case du roadbook, pile au repère. Appuie une fois sur CLR du bas : c’est immédiat, et le total ne bouge pas.', lecon: ['total-partiel', 'À toi : la case 7'], voir: ['partiel-oublie', 'total-zero'] },
  { id: 'total-partiel', th: 'piste', top: 1, q: 'Quelle est la différence entre le total et le partiel ?', dits: ['c’est quoi le partiel', 'c’est quoi le total', 'le total ou le partiel'], mots: 'lequel regarder compteur haut bas gros petit chiffre roadbook deux distances sert signifie veut dire',
    a: 'Le total, en haut, compte depuis le départ. Le partiel, en bas, compte depuis la dernière case. Quand tu approches d’une case, regarde surtout le partiel.', lecon: ['total-partiel'], voir: ['partiel-zero', 'ecart'] },
  { id: 'total-zero', th: 'piste', q: 'Quand est-ce que je remets le total à zéro ?', mots: 'raz remise zero total effacer depart etape reset',
    a: 'Seulement au départ de l’étape. Maintiens CLR du haut 3 secondes.', note: 'En route, n’y touche pas : le total est ta référence pour toutes les cases du roadbook.', lecon: ['total-partiel'], voir: ['recaler', 'partiel-zero'] },
  { id: 'partiel-oublie', th: 'piste', top: 1, q: 'J’ai oublié de remettre le partiel à zéro. Je fais quoi ?', dits: ['j’ai oublié de remettre à zéro', 'j’ai oublié CLR', 'je n’ai pas remis à zéro à la dernière case'], mots: 'oubli oublie rate manque partiel faux trop tard case passee',
    a: 'Pas de panique, ton total est toujours bon. Jusqu’à la prochaine case, compare le total au gros chiffre du roadbook. Au prochain repère sûr, appuie sur CLR du bas, et tu repars comme avant.', lecon: ['total-partiel'], voir: ['partiel-zero', 'recaler'] },
  { id: 'ecart', th: 'piste', top: 1, q: 'Mon total ne correspond pas au roadbook. C’est grave ?', dits: ['la distance est fausse', 'le total est faux', 'il y a un écart', 'j’ai 200 mètres de trop', 'le total est différent du roadbook'], mots: 'ecart decalage different faux fausse pareil distance derive trop pas assez metres correspond colle',
    a: 'Non, ça se corrige. Regarde comment l’écart évolue d’une case à l’autre.', etapes: ['S’il reste le même, recale le total avec DIS SET sur un repère sûr.', 'S’il grandit avec les kilomètres, c’est l’étalonnage qu’il faut refaire.'], lecon: ['recalage'], voir: ['recaler', 'etalonner'] },
  { id: 'recaler', th: 'piste', top: 1, q: 'Comment je recale le total ?', dits: ['à quoi sert DIS SET', 'changer le total', 'recaler', 'comment entrer une distance', 'rentrer une distance'], mots: 'corriger regler changer modifier total recalage recaler dis set distance taper entrer',
    a: 'Fais-le à l’arrêt, sur une case du roadbook dont tu es sûr.', etapes: ['Appuie sur DIS SET. Le total affiche 0,00.', 'Tape la distance de la case. Pour 3,52 km, tape 0, 0, 3, 5, 2.', 'Appuie sur CLR du bas pour valider.'], note: 'Un mauvais chiffre ? Appuie sur CLR du haut, et recommence la saisie.', lecon: ['correction', 'À toi : recale sur la case 9'], voir: ['ecart', 'mauvaise-piste'] },
  { id: 'total-efface', th: 'piste', q: 'J’ai effacé le total par erreur. Je fais quoi ?', dits: ['j’ai remis le total à zéro par erreur', 'mon total est à zéro'], mots: 'efface total erreur zero perdu recuperer clr haut',
    a: 'Ce n’est pas grave, ça se rattrape. Continue avec le partiel jusqu’à la prochaine case.', etapes: ['Arrête-toi sur un repère dont tu es sûr.', 'Règle le total sur sa distance avec DIS SET, et valide avec CLR du bas.', 'Appuie encore sur CLR du bas pour remettre le partiel à zéro.'], lecon: ['recalage', 'À toi : total effacé par erreur'], voir: ['recaler', 'tout-zero'] },
  { id: 'mauvaise-piste', th: 'piste', top: 1, q: 'Je me suis trompé de piste. Je fais quoi ?', dits: ['je suis perdu', 'on s’est trompé'], mots: 'perdu egare perdre mauvais chemin direction route tromper demi tour retrouver retour erreur navigation',
    a: 'Respire, ça arrive à tout le monde. Arrête-toi, et ne cherche pas de raccourci.', etapes: ['Fais demi-tour jusqu’au dernier repère dont tu es sûr.', 'Règle le total sur sa distance avec DIS SET.', 'Remets le partiel à zéro avec CLR du bas, et repars.'], lecon: ['recalage'], voir: ['case-introuvable', 'recaler'] },
  { id: 'case-introuvable', th: 'piste', q: 'Je ne trouve pas la case du roadbook. Quand faut-il s’inquiéter ?', dits: ['j’ai raté la case', 'où est la case'], mots: 'case introuvable absente pas vue ratee manquee depassee trop loin repere doute chercher',
    a: 'Si tu as dépassé la distance prévue de 200 m sans voir le repère, doute. Arrête-toi, puis reviens au dernier repère dont tu es sûr.', lecon: ['recalage'], voir: ['mauvaise-piste', 'ecart'] },
  // ---------------------------------------------------------------- les touches
  { id: 'allumer', th: 'touches', top: 1, q: 'Comment j’allume le Terratrip ?', dits: ['comment on allume', 'où est le bouton', 'bouton on off', 'comment on éteint'], mots: 'allumer demarrer eteindre marche arret bouton on off interrupteur mettre en route',
    a: 'Il n’a pas de touche marche. C’est un interrupteur : en bas, il est allumé ; en haut, il est éteint.', note: 'Le mode d’emploi le place en haut à droite du boîtier. Sur ta R12, on ne le voit pas : il peut être caché par le panneau, ou remplacé par un interrupteur ajouté. Repère-le avant le départ.', lecon: ['prise-en-main', 'À toi : allume l’appareil'], voir: ['ecran-vide', 'eteint-memoire'] },
  { id: 'deux-clr', th: 'touches', q: 'À quoi servent les deux touches CLR ?', dits: ['c’est quoi CLR', 'quel CLR'], mots: 'clr clear enter rouge haut bas difference effacer valider sert',
    a: 'CLR du bas remet le partiel à zéro, tout de suite. Il sert aussi à valider quand tu tapes des chiffres. CLR du haut efface le total, si tu le maintiens 3 secondes.', note: 'Attention sur TSD 1 : là, CLR du haut commande le chrono.', lecon: ['prise-en-main'], voir: ['partiel-zero', 'total-zero'] },
  { id: 'frz', th: 'touches', q: 'À quoi sert la touche FRZ ?', dits: ['c’est quoi FRZ', 'figer l’écran'], mots: 'frz freeze geler figer gel bloquer affichage f lire noter sert touche',
    a: 'Elle fige l’affichage pour lire un chiffre calmement. Un F apparaît à gauche du total. Appuie encore sur FRZ pour relancer.', note: 'Pendant ce temps, le total continue de compter, mais le partiel et la moyenne sont repartis de zéro.', lecon: ['gel'], voir: ['fige', 'moyenne'] },
  { id: 'inverse', th: 'touches', q: 'À quoi sert la touche +/- ?', dits: ['c’est quoi +/-', 'il y a un moins devant le total', 'compter à l’envers'], mots: 'plus moins plusmoins inverse envers decompter reculer signe tiret sens comptage diminue descend sert touche',
    a: 'Elle fait compter à l’envers. C’est utile pour revenir vers un repère que tu as dépassé. Un signe moins s’affiche à gauche du total.', note: 'Appuie encore sur ± pour repasser en comptage normal, sinon tes distances seront fausses.', lecon: ['inverse'], voir: ['mauvaise-piste', 'case-introuvable'] },
  { id: 'probe', th: 'touches', q: 'À quoi sert la touche PROBE ?', dits: ['c’est quoi PROBE', 'changer de sonde', 'écran P OFF'], mots: 'probe sonde capteur p1 p2 off changer selection sert touche',
    a: 'Elle choisit la sonde, le capteur qui compte la distance. Un appui bref passe de P1 à P OFF, puis à P2 si une deuxième sonde est montée. Sur P OFF, plus rien n’est compté.', note: 'Ne la maintiens jamais 3 secondes : cela remet tout à zéro.', lecon: ['sonde'], voir: ['fige', 'tout-zero'] },
  { id: 'tsd', th: 'touches', q: 'À quoi servent les écrans TSD ?', dits: ['c’est quoi TSD'], mots: 'tsd tsd1 tsd2 tsd3 tsd4 ecran regularite changer passer suivant sert touche',
    a: 'Ce sont les quatre écrans de régularité. Maintiens TSD 3 secondes pour passer au suivant.', etapes: ['TSD 1 : le chrono et le partiel.', 'TSD 2 : l’heure et le partiel.', 'TSD 3 : le total et la vitesse.', 'TSD 4 : la moyenne et le partiel.'], numeros: false, lecon: ['moyenne'], voir: ['vitesse', 'moyenne'] },
  { id: 'revenir-dis', th: 'touches', q: 'Je ne vois plus mes distances. Comment y revenir ?', dits: ['à quoi sert DIS', 'où sont mes distances'], mots: 'dis ecran distances revenir retour disparu affichage autre ecran total partiel voir normal',
    a: 'Appuie sur DIS. Tu retrouves le total en haut et le partiel en bas. Tu n’as rien perdu, l’appareil a continué à compter.', lecon: ['prise-en-main', 'À toi : fais le tour des écrans'], voir: ['fige', 'tsd'] },
  { id: 'telecommande', th: 'touches', q: 'À quoi sert la télécommande ?', dits: ['le bouton au pied', 'la télécommande au pied'], mots: 'telecommande pied main pedale t008 t010 distance rzu',
    a: 'Elle remet un compteur à zéro sans toucher le boîtier. Le modèle au pied, T008, remet le partiel à zéro. Le modèle à main, T010, remet le total ou le partiel.', note: 'Je ne sais pas si ta R12 en a une. Regarde s’il y a un bouton relié au Terratrip.', lien: ['#/voiture', 'Voir les contrôles à faire'], voir: ['partiel-zero', 'deux-clr'] },
  { id: 'eteint-memoire', th: 'touches', q: 'Si j’éteins l’appareil, je perds mes distances ?', mots: 'eteindre couper memoire garder perdre conserver batterie contact arret nuit sauvegarde',
    a: 'Non. En se rallumant, il retrouve le total, le partiel, l’heure et le chrono.', note: 'Mais tant qu’il est éteint, il ne compte pas. Si tu as roulé, recale le total au prochain repère sûr.', lecon: ['prise-en-main'], voir: ['recaler', 'allumer'] },
  // ---------------------------------------------------------------- l'étalonnage
  { id: 'etalonnage-quoi', th: 'etalonnage', q: 'C’est quoi, l’étalonnage ?', dits: ['c’est quoi l’étalonnage', 'à quoi sert l’étalonnage'], mots: 'etalonnage calibrage calibration numero impulsions veut dire definition sert pourquoi',
    a: 'C’est ce qui apprend au Terratrip à mesurer juste avec tes pneus. Son numéro dit combien d’impulsions la sonde envoie à chaque kilomètre.', lecon: ['etalonnage-auto'], voir: ['etalonner', 'etalonnage-quand'] },
  { id: 'etalonner', th: 'etalonnage', top: 1, q: 'Comment j’étalonne le Terratrip ?', dits: ['comment étalonner', 'faire l’étalonnage', 'à quoi sert CAL SET', 'régler le Terratrip pour qu’il mesure juste'], mots: 'etalonner etalonnage calibrer calibrage regler reglage un kilometre 1 km 0100 methode faire refaire borne',
    a: 'Il te faut une base de 1 km exact, par exemple entre deux bornes.', etapes: ['Appuie sur CAL, puis encore sur CAL si tu veux garder ton ancien numéro et régler l’autre.', 'Tout de suite après, appuie sur CAL SET, tape 0, 1, 0, 0, puis CLR du bas.', 'À la première borne, remets le partiel à zéro avec CLR du bas.', 'Roule exactement 1 km et lis le partiel. S’il affiche 22,84, ton numéro est 2284.', 'Appuie sur CAL, puis CAL SET, tape ton numéro, et valide avec CLR du bas.'], lecon: ['etalonnage-auto'], voir: ['c1-c2', 'etalonnage-quand'] },
  { id: 'etalonnage-quand', th: 'etalonnage', q: 'Quand faut-il refaire l’étalonnage ?', dits: ['j’ai changé les pneus', 'quand étalonner'], mots: 'quand refaire etalonnage pneu pneus pression charge changer sonde verifier souvent',
    a: 'Vérifie-le après un changement de pneus, de pression, de charge ou de sonde. Refais-le aussi si l’écart avec le roadbook grandit au fil des kilomètres.', lecon: ['etalonnage-auto'], voir: ['etalonner', 'ecart'] },
  { id: 'c1-c2', th: 'etalonnage', q: 'C’est quoi, C1 et C2 ?', dits: ['à quoi sert CAL', 'quel est mon numéro'], mots: 'c1 c2 deux numeros cal changer passer autre voir numero etalonnage lire',
    a: 'Ce sont deux numéros d’étalonnage gardés en mémoire. Par exemple, C1 pour tes pneus actuels, et C2 pour un essai. CAL affiche celui qui sert. Appuie encore sur CAL dans les 3 secondes pour voir l’autre.', note: 'Le numéro qui reste affiché 3 secondes devient celui qui sert.', lecon: ['etalonnage-manuel'], voir: ['etalonner', 'numero-corriger'] },
  { id: 'numero-corriger', th: 'etalonnage', q: 'Le Terratrip compte trop, ou pas assez. Quel numéro mettre ?', mots: 'compte trop pas assez calcul calculer corriger numero etalonnage formule nouveau',
    a: 'Multiplie ton numéro par la distance affichée, puis divise par la distance réelle. Par exemple, avec 2200, si tu lis 1,45 km pour 1,50 km réels, le nouveau numéro est 2127.', lien: ['#/voiture', 'Faire le calcul'], voir: ['etalonner', 'c1-c2'] },
  // ---------------------------------------------------------------- heure, vitesse, moyenne
  { id: 'chrono', th: 'temps', top: 1, q: 'Comment je lance le chrono ?', dits: ['à quoi sert TIME', 'remettre le chrono à zéro'], mots: 'chrono chronometre lancer demarrer depart top arreter remettre zero figer temps',
    a: 'Appuie sur TIME, puis sur CLR du bas au moment du top.', etapes: ['Un appui de plus fige le chrono à l’écran. Il continue de tourner à l’intérieur.', 'Encore un appui, et tu le revois en direct.', 'Pour le remettre à zéro, maintiens CLR du bas 3 secondes.'], numeros: false, note: 'Sur l’écran TSD 1, c’est CLR du haut qui lance le chrono.', lecon: ['chrono', 'À toi : le TOP sur TSD 1'], voir: ['heure', 'avance-retard'] },
  { id: 'heure', th: 'temps', q: 'Comment je règle l’heure ?', dits: ['changer l’heure', 'l’heure est fausse', 'à quoi sert TIME SET'], mots: 'heure horloge montre regler reglage changer mettre pendule minute',
    a: 'Avec la touche TIME SET.', etapes: ['Appuie sur TIME SET.', 'Tape l’heure en quatre chiffres. Pour 9 heures 41, tape 0, 9, 4, 1.', 'Appuie sur CLR du bas à la minute pile. L’heure démarre.'], lecon: ['chrono', 'À toi : règle l’heure à 09:41'], voir: ['chrono', 'erreur'] },
  { id: 'vitesse', th: 'temps', q: 'Comment je vois ma vitesse ?', dits: ['à combien je roule', 'ma vitesse'], mots: 'vitesse km/h kmh afficher voir rapide instantanee compteur tsd3',
    a: 'Elle est sur l’écran TSD 3, en bas. Appuie sur TSD, puis maintiens TSD 3 secondes pour passer d’un écran au suivant, jusqu’au total et à la vitesse.', lecon: ['moyenne'], voir: ['moyenne', 'tsd'] },
  { id: 'moyenne', th: 'temps', q: 'Comment je vois ma moyenne ?', dits: ['ma moyenne', 'la vitesse moyenne'], mots: 'moyenne vitesse moyenne afficher voir tsd4 remettre zero',
    a: 'Elle est sur l’écran TSD 4, en haut. Appuie sur TSD, puis maintiens TSD 3 secondes pour passer d’un écran au suivant.', note: 'Pour la remettre à zéro, appuie sur FRZ, puis encore sur FRZ pour relancer l’affichage. Le partiel repart aussi de zéro.', lecon: ['moyenne', 'À toi : moyenne remise à zéro'], voir: ['avance-retard', 'vitesse'] },
  { id: 'avance-retard', th: 'temps', top: 1, q: 'Comment savoir si je suis en avance ou en retard ?', dits: ['avance ou retard', 'calculer le temps idéal'], mots: 'avance retard ecart temps ideal calcul calculer regularite dans les temps heure',
    a: 'Regarde ton chrono, puis le temps idéal. Si le chrono est plus grand, tu es en retard. S’il est plus petit, tu es en avance.', etapes: ['Temps idéal en secondes : distance en kilomètres, divisée par la moyenne imposée, fois 3600.', 'Un repère facile : à 36 km/h, 1 km prend 100 secondes.'], numeros: false, lecon: ['regularite', 'À toi : fais la lecture'], voir: ['en-retard', 'chrono'] },
  { id: 'en-retard', th: 'temps', q: 'Je suis en retard. Est-ce que j’accélère ?', dits: ['je suis en retard', 'rattraper mon retard', 'je suis à la bourre'], mots: 'retard rattraper accelerer vite foncer limitation village exces',
    a: 'Seulement là où c’est permis et sans danger. Les limitations passent avant le chrono. Sinon, accepte la pénalité, ce n’est pas grave.', lecon: ['regularite', 'Retard dans un village'], voir: ['avance-retard', 'classement'] },
  // ---------------------------------------------------------------- pannes
  { id: 'fige', th: 'panne', top: 1, q: 'Les chiffres ne bougent plus. Je fais quoi ?', dits: ['il ne compte plus', 'ça ne bouge plus', 'c’est quoi le F'], mots: 'bloque fige gele coince bouge plus compte plus avance plus distance arretee marche plus fonctionne plus zero reste',
    a: 'Note d’abord le total et la case où tu es. Ensuite, regarde l’écran.', etapes: ['Un F à gauche du total ? L’affichage est figé. Appuie sur FRZ.', 'P OFF en haut de l’écran ? La sonde est coupée. Appuie brièvement sur PROBE, jusqu’à voir P1.', 'Toujours rien ? Éteins l’appareil 5 à 10 secondes, puis rallume-le. Vérifie aussi le câble de la sonde.'], lecon: ['pannes', 'À toi : le « F » oublié'], voir: ['probe', 'compteur-mort'] },
  { id: 'parasites', th: 'panne', q: 'Il compte alors que la voiture est arrêtée. Pourquoi ?', dits: ['il compte tout seul', 'il compte à l’arrêt'], mots: 'compte tout seul arret arretee affole bizarre parasites clignote fou nimporte quoi incoherent avance seul',
    a: 'Ce sont des parasites électriques, qui viennent souvent de l’allumage du moteur. Éteins l’appareil 5 à 10 secondes à l’interrupteur, puis rallume-le.', note: 'Ensuite, recale le total sur un repère sûr. Si ça revient, éloigne le câble de la sonde des fils de bougie.', lecon: ['pannes', 'À toi : des chiffres affolés'], voir: ['recaler', 'fige'] },
  { id: 'ecran-vide', th: 'panne', q: 'L’écran reste vide. Je fais quoi ?', dits: ['il ne s’allume pas', 'il ne s’allume plus', 'rien ne s’affiche', 'le fusible a grillé', 'l’écran est noir'], mots: 'ecran noir vide eteint allume pas rien affiche fusible alimentation courant panne mort marche pas',
    a: 'Vérifie dans l’ordre l’interrupteur, le fusible de 2 ampères, puis l’alimentation.', note: 'Si l’écran est éclairé mais sans chiffres, fais l’essai d’affichage : appuie sur DIS, puis maintiens ± 3 secondes. Tous les segments doivent s’allumer.', lecon: ['pannes', 'À toi : l’essai d’affichage'], voir: ['allumer', 'compteur-mort'] },
  { id: 'tout-zero', th: 'panne', q: 'Tout est revenu à zéro. Je fais quoi ?', dits: ['tout est à zéro', 'tout s’est effacé', 'j’ai tout effacé', 'j’ai appuyé trop longtemps sur PROBE'], mots: 'tout zero efface perdu remis reset effacer total heure chrono touche 0 probe maintenu disparu',
    a: 'Quelqu’un a sûrement gardé le doigt sur PROBE. Ça se répare.', etapes: ['Au prochain repère sûr, règle le total avec DIS SET.', 'Remets le partiel à zéro avec CLR du bas.', 'Remets l’heure avec TIME SET.'], note: 'Le chrono, lui, est perdu : sers-toi de ta montre.', lecon: ['pannes', 'À toi : tout est à zéro'], voir: ['recaler', 'heure'] },
  { id: 'erreur', th: 'panne', q: 'Il affiche « Erreur » et il bipe. Pourquoi ?', mots: 'erreur error bip bipe sonne message refuse',
    a: 'Il refuse le nombre que tu viens de taper. Un numéro d’étalonnage doit être de 100 ou plus, et une heure doit exister. Tape un nombre correct, puis valide avec CLR du bas.', lecon: ['etalonnage-manuel'], voir: ['etalonner', 'heure'] },
  { id: 'compteur-mort', th: 'panne', q: 'Le Terratrip est en panne. Comment je continue ?', dits: ['il est en panne', 'il est cassé', 'il ne marche plus', 'il ne marche pas'], mots: 'panne casse hs mort sans terratrip secours continuer tomber plus fonctionner',
    a: 'Tu peux continuer sans lui, tranquillement.', etapes: ['Note le kilométrage du compteur de la R12 au dernier repère sûr.', 'À chaque case, ajoute la petite distance du roadbook.', 'Aide-toi de ta montre et des repères du roadbook.'], note: 'Le compteur de la voiture est précis à 100 m près : ralentis et cherche le repère.', lien: ['#/fiches', 'Voir la fiche de secours'], voir: ['ecran-vide', 'fige'] },
  // ---------------------------------------------------------------- raid et app
  { id: 'classement', th: 'raid', q: 'Comment est fait le classement du Bab el Raid ?', mots: 'bab el raid classement gagner points penalite regle vitesse course principe regularite',
    a: 'Ce n’est pas une course de vitesse. Tu suis le roadbook, tu trouves les contrôles, et tu essaies d’arriver dans le temps idéal. L’équipe qui a le moins de points de pénalité gagne.', lecon: ['regularite'], voir: ['avance-retard', 'telephone'] },
  { id: 'pression', th: 'raid', q: 'Quelle pression mettre dans les pneus ?', dits: ['combien je gonfle', 'pression des pneus'], mots: 'pression pneu gonfler gonflage bar',
    a: 'Ça, je ne le sais pas : demande à la personne qui prépare ta R12. Mais une fois la pression choisie, garde-la. Si tu la changes, vérifie l’étalonnage, car le Terratrip ne mesurera plus tout à fait pareil.', lien: ['#/appareil', 'Noter ma pression'], voir: ['etalonnage-quand', 'etalonner'] },
  { id: 'telephone', th: 'raid', q: 'J’ai le droit au GPS ou au téléphone pendant le raid ?', mots: 'gps telephone portable autorise droit interdit reglement application waze maps',
    a: 'Le guide de participation de 2025 demande un téléphone par personne, et il dit que certains GPS sont interdits. Lis le règlement sportif de ton édition, ou demande à l’organisation avant de partir.', note: 'Cette app, elle, sert à t’entraîner à l’arrêt.', lien: ['#/fiches', 'Voir les fiches à imprimer'], voir: ['classement', 'materiel'] },
  { id: 'commencer', th: 'raid', q: 'Je débute. Par quoi je commence ?', dits: ['comment ça marche', 'aide-moi', 'je ne comprends rien'], mots: 'commencer debuter debutant debut apprendre premiere lecon ordre programme aide perdu app comprends rien',
    a: 'Commence par la leçon Prise en main, elle dure quatre minutes. Ensuite, suis les étapes de l’accueil dans l’ordre. Je reste là si tu as une question.', lecon: ['prise-en-main'], voir: ['total-partiel', 'sans-internet'] },
  { id: 'sans-internet', th: 'raid', q: 'Est-ce que l’app marche sans Internet ?', dits: ['comment installer l’application'], mots: 'installer telecharger internet reseau connexion hors ligne wifi 4g desert avion marche fonctionne app application',
    a: 'Oui. Ouvre-la une fois avec du réseau, avant de partir. Dans la page Aide, vérifie qu’elle est prête hors connexion. Tu y trouves aussi comment l’installer.', lien: ['#/aide', 'Ouvrir l’aide'], voir: ['commencer', 'texte-voix'] },
  { id: 'texte-voix', th: 'raid', q: 'Comment changer la voix ou la taille du texte ?', dits: ['je n’entends pas la voix', 'c’est écrit trop petit'], mots: 'voix couper son muet taille texte grand petit lire ecriture police vitesse lente parler reglage affichage',
    a: 'Le bouton AA, en haut de l’écran, agrandit le texte. Le bouton à côté coupe ou remet ma voix. Tous les réglages sont dans la page Aide.', lien: ['#/aide', 'Ouvrir l’aide'], voir: ['commencer', 'sans-internet'] },
];
export const faq = (id) => FAQ.find(f => f.id === id);

/** Quand rien ne convient : le dire, plutôt qu'inventer. */
export const SANS_REPONSE = 'Là, je n’ai pas la réponse, et je ne veux pas inventer. Essaie avec d’autres mots, ou choisis une question.';
export const ECOUTE = 'Oui ? Je t’écoute.';
export const PAS_SURE = 'Je ne suis pas sûre d’avoir compris. Est-ce que c’est une de ces questions ?';
/** Morceaux dits et surlignés un par un. */
export const answerTalk = (f) => [f.a, ...(f.etapes || []), ...(f.note ? [f.note] : [])];
/** Tout ce que Bravette dit dans ce panneau. */
export const faqTexts = () => [ECOUTE, SANS_REPONSE, PAS_SURE, ...FAQ.flatMap(answerTalk)];

const PAGE = {
  sim: 'partiel-zero mauvaise-piste case-introuvable partiel-oublie annoncer ecart', briefing: 'annoncer role partiel-zero mauvaise-piste courage', debrief: 'faute mauvaise-piste ecart avance-retard partiel-oublie',
  parcours: 'roadbook commencer partiel-zero mauvaise-piste', lecons: 'commencer total-partiel etalonner', seance: 'courage deux-clr tsd',
  fiches: 'avant-depart materiel compteur-mort telephone', voiture: 'allumer etalonner probe pression', appareil: 'c1-c2 telecommande pression', historique: 'faute avance-retard', aide: 'texte-voix sans-internet commencer', niveau: 'courage commencer',
};
const TOUCHE = { FRZ: 'frz', CAL: 'c1-c2', CALSET: 'etalonner', TSD: 'tsd', DIS: 'revenir-dis', DISSET: 'recaler', TIME: 'chrono', TIMESET: 'heure', PM: 'inverse', PROBE: 'probe', CLR: 'total-zero', ENTER: 'partiel-zero', SWITCH: 'allumer' };
/** Questions proposées d'abord : celles de l'étape ouverte (touches citées, titre), de sa leçon ou de la page, puis les plus courantes. */
export function suggested(hash = '', step = '', keys = []) {
  const [, page, id] = String(hash).match(/^#\/([\w-]*)\/?([\w-]*)/) || [];
  const les = page === 'lecon' ? FAQ.filter(f => f.lecon && f.lecon[0] === id) : [];
  const here = [...les.filter(f => step && f.lecon[1] && f.lecon[1].replace('À toi : ', '').toLowerCase() === step.toLowerCase()), ...(les.length ? keys.map(k => faq(TOUCHE[k])).filter(Boolean) : []), ...les, ...(PAGE[page] || '').split(' ').map(faq).filter(Boolean)];
  return { here: here.length > 0, list: [...new Set([...here.slice(0, 6), ...FAQ.filter(f => f.top)])].slice(0, 6) };
}

// ---------------------------------------------------------------- recherche
const VIDES = new Set('a ai as au aux avec c ca ce cela ces cette comme comment d dans de des du elle en encore est et etre fais fait faire faut il ils j je l la le les leur lui m ma mais me mes moi mon n ne nous on ou par pas peut peux pour qu que quel quelle quels quelles qui s sa se ses si sont sur t ta te tes toi ton tu un une va veux vous y quest cest jai suis ete avoir alors bien donc utiliser dois doit bonjour bravette stp merci svp terratrip appareil'.split(' '));
const DOUX = { plusmoins: 'inverse', calibrer: 'etalonner', calibration: 'etalonnage', calibrage: 'etalonnage', capteur: 'sonde', bouton: 'touche', km: 'kilometre', kmh: 'vitesse', paume: 'perdu', paumes: 'perdu', reset: 'zero', raz: 'zero' };
/** Mots utiles d'une phrase : sans accents, sans mots vides, au singulier. */
export function words(s) {
  return String(s).toLowerCase().replace(/\+ ?\/ ?[-−]|±/g, ' plusmoins ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/km ?\/ ?h/g, 'kmh')
    .replace(/\b(tsd|c|p) (\d)\b/g, '$1$2').split(/[^a-z0-9]+/).filter(w => w && !VIDES.has(w)).map(w => DOUX[w] || w).map(stem);
}
// racine approchée : « remets », « remettre » et « remise » se rejoignent
const stem = (w) => /\d/.test(w) || w.length < 5 ? w.replace(/(?<=\w{3})[sx]$/, '') : w.replace(/(issement|ements?|ations?|ages?|euses?|eurs?|antes?|ants?|ees?|ers?|ez|ent|es|e|s|x|r|t|is|ir|it|i)$/, '').replace(/(.)\1$/, '$1');
/** Une faute de frappe au plus, sur les mots assez longs. */
function near(a, b) {
  if (a === b) return 1;
  const n = Math.min(a.length, b.length);
  if (n >= 4 && (a.startsWith(b) || b.startsWith(a)) && Math.abs(a.length - b.length) <= 3) return .8;
  if (n < 5 || Math.abs(a.length - b.length) > 1) return 0;
  let i = 0; while (i < n && a[i] === b[i]) i++;
  const swap = a.length === b.length && a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
  return swap || a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1) ? .7 : 0;
}
// Mots de liaison : ils ne disent pas de quoi on parle, mais départagent « il est à zéro » et « tout est à zéro ».
const LIENS = new Set(['quand', 'quoi', 'tout', 'tou', 'toute', 'sert']);
const useful = (t) => words(t).filter(w => !LIENS.has(w));
const loose = (t) => [...new Set([...words(t), ...String(t).toLowerCase().split(/[^a-zà-ÿ]+/).filter(w => ['pas', 'plus', 'comment', 'où'].includes(w))])];
const INDEX = FAQ.map(f => {
  const m = new Map(), put = (t, w) => { for (const x of useful(t)) m.set(x, Math.max(w, m.get(x) || 0)); };
  put([f.a, ...(f.etapes || []), f.note || ''].join(' '), .3); put(f.mots, .85); put([f.q, ...(f.dits || [])].join(' '), 1);
  return { f, m, dits: [f.q, ...(f.dits || [])].map(loose) };
});
const rare = new Map();
for (const { m } of INDEX) for (const [w, p] of m) if (p > .3) rare.set(w, (rare.get(w) || 0) + 1);
const weight = (w) => { let n = rare.get(w); if (!n) for (const [x, k] of rare) if (near(w, x)) n = Math.max(n || 0, k); return Math.log(1 + FAQ.length / (n || 2)); };
/** Ressemblance de deux phrases, de 0 à 1. */
const alike = (a, b) => { const v = (x) => rare.has(x) ? weight(x) : 1, hit = a.reduce((s, x) => s + v(x) * Math.max(0, ...b.map(y => near(x, y))), 0); return 2 * hit / ([...a, ...b].reduce((s, x) => s + v(x), 0) || 1); };

/** Réponses classées, de la plus proche à la moins proche ; sure : part de la question reconnue, de 0 à 1. */
export function search(text) {
  const q = [...new Set(useful(text))], all = loose(text); if (!all.length) return [];
  const w = q.map(weight), sum = w.reduce((a, b) => a + b, 0);
  return INDEX.map(({ f, m, dits }) => {
    let s = 0;
    q.forEach((x, k) => { let best = m.get(x) || 0; if (best < 1) for (const [y, p] of m) { const v = near(x, y) * p; if (v > best) best = v; } s += w[k] * best; });
    const same = Math.max(...dits.map(d => alike(all, d))), sure = Math.max(sum ? s / sum : 0, same > .85 ? same : 0);
    return { f, sure, score: sure + .6 * same };
  }).filter(r => r.sure > .2).sort((a, b) => b.score - a.score || (b.f.top || 0) - (a.f.top || 0));
}
export const SUR = .62;
/** La réponse, si elle est assez sûre ; sinon null et les questions voisines. */
export function ask(text) {
  const r = search(text);
  return { f: r.length && r[0].sure >= SUR ? r[0].f : null, near: r.filter(x => x.sure > .3).slice(0, 4).map(x => x.f) };
}
