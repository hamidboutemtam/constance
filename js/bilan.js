import { ajouterJours, lundiDe } from './dates.js';
import { estJoursLongs } from './modele.js';
import { appliquerObjectifs, estRamadan } from './semaines.js';
import { compter, deuxDernieres, joursLus, requis, semainesCompletes, tenue } from './regles.js';

// Le premier élément de chaque liste ne sert qu'à alléger.
const PALIERS = {
  mosquee: [[0, 1], [1, 0], [1, 1], [2, 0], [2, 1]]
    .map(([joursMosquee, prieresIsolees]) => ({ joursMosquee, prieresIsolees })),
  coran: [5, 10, 15, 20].map(minutesCoran => ({ minutesCoran }))
};

// Un jour de mosquée vaut 2 prières, ou une seule pendant les jours longs.
const charge = (objectifs, axe, parJour = 2) => axe === 'mosquee'
  ? objectifs.joursMosquee * parJour + objectifs.prieresIsolees
  : objectifs.minutesCoran;

export function palierVoisin(reglages, axe, sens, lundi) {
  const parJour = estJoursLongs(reglages, lundi) ? 1 : 2;
  const actuelle = charge(reglages.objectifs, axe, parJour);
  return (sens === 'monter'
    ? PALIERS[axe].find(p => charge(p, axe, parJour) > actuelle)
    : PALIERS[axe].findLast(p => charge(p, axe, parJour) < actuelle)) ?? null;
}

function semainesAuPalier(etat, axe, completes) {
  const actuelle = charge(etat.reglages.objectifs, axe);
  const rupture = completes.findLastIndex(l => charge(etat.semaines[l].objectifs, axe) < actuelle);
  return completes.length - 1 - rupture;
}

function evaluer(etat, axe, completes, cible) {
  const { reglages } = etat;
  const lundis = deuxDernieres(etat, completes, axe);
  const { prevu, tenu } = compter(etat, lundis, axe);
  const apresRamadan = cible > reglages.ramadan.fin;
  const attente = axe === 'mosquee' && !apresRamadan ? 2 : 4;
  let pret = lundis.length === 2 && lundis.every(l => tenue(etat, l, axe)) && tenu >= requis(prevu)
    && semainesAuPalier(etat, axe, completes) >= attente;
  if (axe === 'coran') {
    const auBut = lundis.reduce((n, l) => n + joursLus(etat, l, etat.semaines[l].objectifs.minutesCoran), 0);
    pret &&= auBut >= requis(prevu);
  }
  const part = prevu === 0 ? null : tenu / prevu;
  let proposition = 'rester';
  if (pret && palierVoisin(reglages, axe, 'monter', cible)) proposition = 'monter';
  else if (part !== null && part < 0.5 && palierVoisin(reglages, axe, 'alleger', cible)) proposition = 'alleger';
  return { proposition, part };
}

// Jours de Coran sans aucune saisie, dans une semaine où ils peuvent changer le résultat.
const coranACompleter = (etat, lundis, aujourdhui) => lundis
  .filter(l => { const { prevu, tenu } = compter(etat, [l], 'coran'); return tenu < prevu; })
  .flatMap(l => [0, 1, 2, 3, 4, 5, 6].map(j => ajouterJours(l, j)))
  .filter(date => date <= aujourdhui && !etat.coran[date]);

export function bilanDu(etat, aujourdhui) {
  const { reglages } = etat;
  const enCours = lundiDe(aujourdhui);
  if (estRamadan(reglages, enCours)) return null;
  // Après le Ramadan, on repart sur de nouvelles semaines.
  const completes = semainesCompletes(etat, aujourdhui)
    .filter(l => enCours <= reglages.ramadan.fin || l > reglages.ramadan.fin);
  const nouvelles = completes.filter(l => !etat.dernierBilan || l > etat.dernierBilan);
  if (nouvelles.length < 2) return null;
  const lundi = completes.at(-1);
  const cible = lundi === enCours ? ajouterJours(enCours, 7) : enCours;
  return {
    lundi,
    cible,
    coranACompleter: coranACompleter(etat, nouvelles, aujourdhui),
    mosquee: evaluer(etat, 'mosquee', completes, cible),
    coran: evaluer(etat, 'coran', completes, cible)
  };
}

export function appliquerBilan(etat, choix, aujourdhui) {
  const bilan = bilanDu(etat, aujourdhui);
  if (!bilan) throw new Error('Aucun bilan à faire pour le moment.');
  const { reglages } = etat;
  for (const axe of ['mosquee', 'coran']) {
    const palier = choix[axe] === 'rester' ? null : palierVoisin(reglages, axe, choix[axe], bilan.cible);
    if (palier) Object.assign(reglages.objectifs, palier);
  }
  etat.dernierBilan = bilan.lundi;
  appliquerObjectifs(etat, bilan.cible, aujourdhui);
}
