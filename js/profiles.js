// Profil d'appareil et identification.
import { MODEL_CAPS } from './device.js';

export const MANUAL = {
  title: 'Mode d’emploi Terratrip 202 PLUS / 303 PLUS (« Tripmeters – Fitting and Operating Instructions »)',
  short: 'mode d’emploi 202 PLUS / 303 PLUS',
  where: 'terratrip.com › Manuels › modèles arrêtés (« Discontinued », versions anglaise et française)',
  url: 'https://terratrip.com/fr/pages/manuals',
};

export const PROFILES = {
  '303P': {
    id: '303P',
    name: 'Terratrip 303 PLUS',
    status: 'identifié sur ta photo',
    source: `Photo de l’appareil monté dans la R12 (façade « Terratrip 303 plus – RALLY COMPUTER ») + ${MANUAL.title}.`,
    note: 'Les 12 touches de la photo (FRZ/1, CAL/2, TSD/3, CAL SET/4, DIS/5, DIS SET/6, TIME/7, TIME SET/8, +/-/9, PROBE/0, CLR du haut, CLR/ENTER du bas) sont exactement celles décrites pour le 303 PLUS. Le 202 PLUS n’a que distance et vitesse (touche SPD) : pas de TIME ni de TSD.',
  },
};

export const PROBE_TYPES = {
  inconnu: 'Inconnue (à vérifier)',
  roue: 'Sonde de roue (vise les vis du disque, filetage M14×1)',
  cable: 'Sonde sur câble de compteur (universelle)',
  boite: 'Sonde sur boîte (type japonais)',
  none: 'Aucune',
};

export const DEFAULT_SETUP = {
  profile: '303P',
  rzu: 'inconnu', // none / T008 / T010 / inconnu
  probe1: 'inconnu',
  probe2: 'none',
  cal1: '', cal2: '',
  tyres: '145 SR 13 (à vérifier)', pressure: '',
  pilot: '', copilot: '',
  swStart: '',
  allowedTools: '',
  edition: '',
};

// Anciennes valeurs (profil GeoTrip enregistré avant la correction du modèle)
export function migrateSetup(s) {
  const o = Object.assign({}, s);
  if (o.profile !== '303P') o.profile = '303P';
  if (o.rzu === 'T011G') o.rzu = 'T010';
  for (const k of ['probe1', 'probe2']) if (o[k] && !(o[k] in PROBE_TYPES)) o[k] = { T005: 'roue', T005A: 'roue', T006: 'cable', T007: 'boite' }[o[k]] || (k === 'probe2' ? 'none' : 'inconnu');
  delete o.gps; delete o.remote; delete o.lang; delete o.revision; delete o.confirmedByUser;
  return o;
}

// Traduit le profil + accessoires en capacités du simulateur.
// « inconnu » : sonde simulée sur l'entrée 1 ; télécommande simulée absente.
export function deviceConfig(setup) {
  const caps = MODEL_CAPS['303P'];
  const acc = {
    rzu: ['T008', 'T010'].includes(setup.rzu) ? setup.rzu : 'none',
    probe1: setup.probe1 === 'none' ? 'none' : (setup.probe1 || 'inconnu'),
    probe2: setup.probe2 || 'none',
  };
  return { caps, acc };
}

export function profileWarnings(setup) {
  const w = [];
  if (setup.probe1 === 'inconnu') w.push('Sonde : type inconnu. Sur une R12, regarde la roue arrière (sonde vissée face aux vis du disque ou du tambour) ou le câble de compteur derrière le tableau de bord. Simulée sur l’entrée 1.');
  if (setup.rzu === 'inconnu') w.push('Télécommande de remise à zéro (RZU) : inconnue. Cherche un bouton au pied (T008) ou un boîtier à main (T010) relié au Terratrip. Simulée comme absente.');
  if (!setup.cal1) w.push('Numéro d’étalonnage : pas encore noté. Appuie sur CAL sur l’appareil et recopie le chiffre (C1 et C2) dans le formulaire.');
  return w;
}
