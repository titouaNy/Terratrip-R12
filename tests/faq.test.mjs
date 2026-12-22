// Bravette : ses réponses sont complètes, et une question écrite avec d'autres mots trouve la bonne.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FAQ, THEMES, ask, faq, faqTexts, suggested, answerTalk } from '../js/faq.js';
import { LESSONS } from '../js/lessons.js';
import { clipId, flow, speakable } from '../js/voice.js';
import { CLIPS } from '../js/voix.js';

test('chaque réponse est courte et mène quelque part', () => {
  assert.equal(new Set(FAQ.map(f => f.id)).size, FAQ.length);
  for (const f of FAQ) {
    assert.ok(THEMES.some(t => t[0] === f.th), f.id);
    assert.ok(answerTalk(f).join(' ').length < 620, `${f.id} : trop long`);
    for (const v of f.voir) assert.ok(faq(v) && v !== f.id, `${f.id} → ${v}`);
    if (f.lecon) { const L = LESSONS.find(l => l.id === f.lecon[0]); assert.ok(L, f.id); if (f.lecon[1]) assert.ok(L.steps.some(s => s.title === f.lecon[1]), `${f.id} : ${f.lecon[1]}`); }
    assert.ok(f.lecon || f.lien, f.id);
    assert.equal(ask(f.q).f, f, `sa propre question : ${f.q}`);
  }
});

const DITS = {
  'partiel-zero': ['quand remettre le partiel a zero', 'a quel moment je fais la raz du partiel', 'je remets à zéro à chaque case ?'],
  'total-partiel': ['c’est quoi le partiel', 'difference total partiel', 'lequel je regarde le total ou le partiel'],
  'partiel-oublie': ['j’ai oublié le partiel', 'jai oublier de remettre a zero'],
  ecart: ['le total est différent du roadbook', 'j’ai 50 metres d’ecart avec le roadbook', 'la distance est fausse'],
  recaler: ['comment corriger le total', 'recaler', 'comment utiliser dis set', 'changer le total'],
  'mauvaise-piste': ['je suis perdu', 'on s’est trompé de chemin', 'mauvaise route', 'on est paumés'],
  'case-introuvable': ['je trouve pas la case', 'j’ai raté une case'],
  allumer: ['comment on allume', 'ou est le bouton marche', 'comment l’eteindre'],
  frz: ['c’est quoi FRZ', 'a quoi sert freeze'],
  inverse: ['a quoi sert +/-', 'touche ±', 'compter à l’envers'],
  probe: ['c’est quoi probe', 'changer de sonde'],
  tsd: ['c’est quoi TSD', 'comment passer au tsd suivant'],
  etalonner: ['comment étalonner', 'faire l’étalonnage', 'comment calibrer', 'etaloner le terratrip'],
  'etalonnage-quand': ['j’ai changé de pneus', 'faut il refaire l’etalonnage'],
  'c1-c2': ['c1 c2', 'c’est quoi C2'],
  chrono: ['lancer le chrono', 'comment demarrer le chronometre', 'remettre le chrono à zéro'],
  heure: ['régler l’heure', 'mettre à l’heure', 'changer l’heure'],
  vitesse: ['voir ma vitesse', 'à combien je roule en km/h'],
  moyenne: ['ma moyenne', 'vitesse moyenne', 'remettre la moyenne à zéro'],
  'avance-retard': ['suis-je en avance', 'calculer le temps idéal', 'avance ou retard'],
  'en-retard': ['je suis en retard', 'rattraper le retard'],
  fige: ['ça ne bouge plus', 'les chiffres sont bloqués', 'le compteur est figé', 'il ne compte plus'],
  parasites: ['il compte tout seul', 'il compte à l’arrêt', 'parasites'],
  'ecran-vide': ['l’écran est noir', 'rien ne s’affiche', 'il ne s’allume pas', 'fusible'],
  'tout-zero': ['tout est à zéro', 'tout s’est effacé'],
  erreur: ['il affiche erreur', 'pourquoi il bipe'],
  'compteur-mort': ['le terratrip est en panne', 'terratrip cassé'],
  classement: ['comment on gagne le raid', 'penalites'],
  pression: ['quelle pression dans les pneus'],
  role: ['quel est mon rôle', 'je suis copilote, des conseils ?'],
  annoncer: ['qu’est-ce que je dis au pilote', 'comment annoncer'],
  'avant-depart': ['quoi vérifier avant le départ'],
  materiel: ['qu’est-ce que j’emporte', 'faut-il une boussole'],
  doute: ['je ne suis pas sûr de moi, j’hésite'],
  faute: ['j’ai fait une bêtise'],
  courage: ['j’ai peur', 'c’est difficile', 'je n’y arriverai jamais'],
  'mal-au-coeur': ['je suis malade en voiture'],
  telephone: ['gps autorisé ?', 'j’ai le droit au téléphone'],
  commencer: ['par où commencer', 'je suis débutant'],
  'sans-internet': ['ça marche hors ligne ?', 'sans réseau'],
  'texte-voix': ['couper la voix', 'texte plus grand'],
};
test('une question écrite avec d’autres mots trouve la bonne réponse', () => {
  const ko = [];
  for (const [id, l] of Object.entries(DITS)) for (const t of l) { const r = ask(t).f; if (r?.id !== id) ko.push(`${t} → ${r?.id ?? 'rien'} (attendu ${id})`); }
  assert.deepEqual(ko, []);
});
test('hors sujet : Bravette le dit au lieu d’inventer', () => {
  const ko = [];
  for (const t of ['quel temps fera-t-il demain', 'où dormir au Maroc', 'combien coûte un Terratrip neuf', 'quelle huile mettre dans le moteur', 'raconte-moi une blague', 'qui a gagné la coupe du monde', 'comment changer une roue', 'le moteur chauffe', 'azerty', '???', '', 'je n’ai plus d’essence', 'comment réparer l’embrayage', 'à quelle heure est le départ']) { const r = ask(t).f; if (r) ko.push(`${t} → ${r.id}`); }
  assert.deepEqual(ko, []);
});
test('les questions proposées suivent la page ouverte', () => {
  assert.equal(suggested('#/').list.length, 6);
  assert.equal(suggested('#/lecon/gel').list[0].id, 'frz');
  assert.equal(suggested('#/lecon/pannes', 'Le « F » oublié').list[0].id, 'fige');
  assert.equal(suggested('#/fiches').list[0].id, 'avant-depart');
  assert.equal(suggested('#/sim').list[0].id, 'partiel-zero');
});
test('voix du panneau : toutes les réponses sont enregistrées, ou aucune', () => {
  const ids = new Set(faqTexts().flatMap(t => flow(speakable(t))).map(clipId)), n = [...ids].filter(i => CLIPS.has(i)).length;
  assert.ok(n === 0 || n === ids.size, `${n} phrases enregistrées sur ${ids.size}`);
});
