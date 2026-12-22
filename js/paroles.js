// Tout ce que la voix peut dire. Les phrases de la liste sont enregistrées d'avance (outils/voix.py → voix/, js/voix.js).
// Phrases courtes et réutilisables : « Dans 90 m. » + « Légèrement à droite. » servent à toutes les cases.
import { LESSONS, EFFECTS, NOOP, stepSpeech, stepTalk, REMEDY } from './lessons.js';
import { SCENARIOS } from './scenarios.js';
import { faqTexts } from './faq.js';

import { htmlToText, chunks, flow, speakable } from './voice.js';

/** Présentation de la coach, à la première ouverture (js/bravette.js). */
export const INTRO = [
  'Bonjour, je suis Bravette, ta coach pour le raid.',
  'Je vais t’accompagner pas à pas pour apprendre à te servir du Terratrip et à lire un roadbook.',
  'Prends ton temps, tu peux me réécouter autant de fois que tu veux.',
  'Quand tu es prêt, appuie sur Commencer, et on y va ensemble.',
];
/** Un mot d'accueil sur les pages où il n'y a pas de consigne à suivre ; dit une fois par ouverture de l'app. */
export const PAGES = {
  lecons: 'Voici toutes les leçons. Suis-les dans l’ordre, ou choisis celle qui t’intéresse.',
  parcours: 'Ici, tu prends la piste avec le roadbook. Si tu débutes, choisis Premiers kilomètres.',
  voiture: 'Voici les contrôles à faire sur la vraie voiture, à l’arrêt. Coche-les un par un.',
  appareil: 'Ici, note ce que tu sais de ton Terratrip. Si tu ne sais pas, ne change rien.',
  fiches: 'Voici quatre fiches à imprimer, pour le garage et pour la voiture.',
  historique: 'Ici, tu retrouves tes exercices et tes leçons terminées.',
  niveau: 'Voici ton niveau. Chaque exercice réussi te fait progresser.',
  aide: 'Ici, tu règles ma voix et la taille du texte. Et si tu as une question, touche le petit soleil.',
};
/** Encouragements : courts, variés, jamais deux fois le même de suite. */
export const COURAGE = {
  bravo: ['Bien joué, c’est exactement ça.', 'Parfait, tu as le bon geste.', 'Super, ça rentre tout seul.', 'C’est tout bon, continue comme ça.'],
  erreur: ['Ce n’est pas grave, on apprend en se trompant. Reprends tranquillement.', 'Prends ton temps, je suis là.', 'Respire, et relis la consigne. Tu vas y arriver.'],
  avant: ['Tu connais déjà les gestes. Prends une case à la fois, je reste avec toi.', 'C’est plus long, et c’est normal d’hésiter. Avance à ton rythme.'],
  rate: ['Ce n’est pas grave, c’est ici qu’on a le droit de se tromper.', 'Chaque essai te rend plus solide pour le raid.', 'Souffle un peu. La prochaine fois sera plus facile.'],
  reussi: ['Quel beau travail. Ton pilote peut compter sur toi.', 'Tu prends de l’assurance, et ça se voit.', 'Je suis fière de toi.'],
};
const dernier = {};
export function courage(quoi) { const l = COURAGE[quoi]; let k; do k = Math.floor(Math.random() * l.length); while (k === dernier[quoi]); dernier[quoi] = k; return l[k]; }
export const PITCH = {
  'prise-en-main': 'Découvrir les touches et les deux écrans du Terratrip.',
  'total-partiel': 'Comprendre les deux compteurs : le total et le partiel.',
  'premiers-km': 'Rouler sur une piste et suivre le roadbook, case par case.',
  'etalonnage-auto': 'Régler l’appareil pour qu’il mesure juste, sur 1 km.',
  'etalonnage': 'Voir qu’un appareil compte faux, et le corriger.',
  'recalage': 'Que faire quand on s’est trompé de chemin.',
  'erreur-piste': 'Se tromper de piste, s’en rendre compte, revenir.',
  'regularite': 'Rouler à la bonne moyenne : ni en avance, ni en retard.',
  'etape-complete': 'Une vraie étape, du départ à l’arrivée.',
};
/** Accueil : où on en est et quoi faire. next : { id, title } ou null quand tout est fait. */
export const homeTalk = (n, idx, total, next) => next
  ? `Bonjour ! ${n ? 'On continue' : 'On commence'}, étape ${idx + 1} sur ${total}. ${next.title}. ${PITCH[next.id] || ''} Appuie sur le grand bouton jaune.`
  : 'Bonjour ! Bravo, tu as terminé toutes les étapes. Tu peux refaire l’étape complète pour garder la main.';
export const briefTalk = (scn) => `${scn.title}. ${scn.summary} Ce que tu vas faire. ${scn.objectives.map(o => o.replace(/([^.!?])$/, '$1.')).join(' ')} Appuie sur Démarrer quand tu es prêt.`;
export const debriefTalk = (verdict, clean, labels) => `Débriefing. ${verdict}. ${clean ? 'Aucun point de pénalité, bravo !' : 'Le détail est à l’écran.'} ${labels.length ? `À retravailler. ${labels.map(l => l + '.').join(' ')}` : ''}`;
export const quizTalk = (c) => `${c.ok ? 'Bonne réponse.' : 'Non.'} ${c.why}${c.ok ? '' : ' Essaie encore.'}`;
export const hintTalk = (s, solution) => solution ? `Solution. ${htmlToText(s.hint)}` : `Une piste. ${s.clue}`;
export const doneTalk = (nxt) => `Leçon terminée, bravo ! ${nxt ? `La suite. ${nxt.title}.` : 'Tu peux passer aux parcours.'}`;
/** Écart à un contrôle, à la seconde jusqu'à une minute. */
export const gapTalk = (d) => { const r = Math.round(d), a = Math.abs(r), s = r > 0 ? 'retard' : 'avance'; return !r ? 'Pile à l’heure.' : a > 60 ? `Plus d’une minute ${r > 0 ? 'de retard' : 'd’avance'}.` : `${a} seconde${a > 1 ? 's' : ''} ${r > 0 ? 'de ' : 'd’'}${s}.`; };

/** Textes fixes de l'app, dits par blocs entiers ; ceux de la piste sont relevés en plus en jouant les parcours (outils/phrases.mjs). */
export function fixedTexts() {
  const T = [...INTRO, ...Object.values(PAGES), ...Object.values(COURAGE).flat(), 'Appuie sur Suivant.', 'Appuie sur Terminer.', ...faqTexts(), 'Voix activée. Je te guide.', 'Voilà ma voix. Je te guide pendant les leçons et sur la piste.', 'Réussi.', 'Bravo, réussi ! Appuie sur Suivant.', 'Bravo, réussi ! Appuie sur Terminer.', 'À toi maintenant. L’étape repart de zéro.', 'Besoin d’aide ? Appuie sur Une piste, ou sur Montre-moi.', doneTalk(null), ...Object.values(EFFECTS), ...Object.values(NOOP)];
  const items = [...LESSONS, ...SCENARIOS].filter(x => PITCH[x.id]);
  for (const [id] of Object.entries(PITCH)) { const i = Object.keys(PITCH).indexOf(id), x = items.find(y => y.id === id); T.push(homeTalk(1, i, 9, x)); if (!i) T.push(homeTalk(0, i, 9, x)); }
  T.push(homeTalk(9, -1, 9, null));
  for (const L of LESSONS) {
    T.push(doneTalk(L));
    for (const s of L.steps) {
      T.push(...stepSpeech(s));
      if (s.t === 'task') { T.push(stepTalk(s, true), hintTalk(s, true)); if (s.clue) T.push(hintTalk(s)); }
      if (s.t === 'quiz') T.push(...s.choices.map(quizTalk));
      for (const q of [...(s.seq || []), ...(s.show || [])]) if (q.say) T.push(q.say);
    }
  }
  for (const s of SCENARIOS) T.push(briefTalk(s));
  for (const v of ['Parfait', 'Réussi', 'À retravailler', 'Exercice non terminé']) T.push(debriefTalk(v, true, []), debriefTalk(v, false, []));
  for (let d = -61; d <= 61; d++) T.push(gapTalk(d));
  for (let k = 1; k <= 6; k++) T.push(`Contrôle ${k}.`);
  return T;
}
/** Bouts de texte réunis sur le moment (débriefing) : une phrase à la fois. */
export const looseTexts = () => [...['Parfait', 'Réussi', 'À retravailler', 'Exercice non terminé'].map(v => debriefTalk(v, false, Object.values(REMEDY).map(r => r.label)))];
/** Phrases prêtes à enregistrer, sans doublon. */
export const phrases = (blocks, loose = []) => [...new Set([...blocks.flatMap(t => flow(speakable(t))), ...loose.flatMap(t => chunks(speakable(t)))])];
