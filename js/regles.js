import { ajouterJours, ecartJours, lundiDe } from './dates.js';
import { MINIMUM, PRIERES } from './modele.js';
import { estRamadan } from './semaines.js';

export const requis = prevu => (prevu === 0 ? 0 : Math.max(1, Math.floor((prevu * 4) / 5)));

const minutesLe = (etat, date) => etat.coran[date]?.minutes ?? 0;

export const joursLus = (etat, lundi, seuil) =>
  [0, 1, 2, 3, 4, 5, 6].filter(j => minutesLe(etat, ajouterJours(lundi, j)) >= seuil).length;

const somme = comptes => comptes.reduce(
  (total, c) => ({ prevu: total.prevu + c.prevu, tenu: total.tenu + c.tenu }), { prevu: 0, tenu: 0 });

const compteMosquee = (etat, lundis) => somme(lundis.map(lundi => {
  const comptees = etat.semaines[lundi].prieres.filter(p => p.etat !== 'impossible');
  return { prevu: comptees.length, tenu: comptees.filter(p => p.etat === 'faite').length };
}));

const compteCoran = (etat, lundis) => somme(lundis.map(lundi => {
  const impossibles = [0, 1, 2, 3, 4, 5, 6].filter(j => etat.coran[ajouterJours(lundi, j)]?.impossible).length;
  const prevu = Math.max(0, etat.semaines[lundi].objectifs.joursCoran - impossibles);
  return { prevu, tenu: Math.min(prevu, joursLus(etat, lundi, MINIMUM)) };
}));

export const compter = (etat, lundis, axe) => (axe === 'mosquee' ? compteMosquee : compteCoran)(etat, lundis);

export const totalMosquee = (etat, lundi) =>
  etat.semaines[lundi].prieres.filter(p => p.etat === 'faite').length + etat.semaines[lundi].autres;

export function tenue(etat, lundi, axe) {
  if (axe !== 'total') {
    const { prevu, tenu } = compter(etat, [lundi], axe);
    return prevu === 0 ? null : tenu >= requis(prevu);
  }
  const axes = [tenue(etat, lundi, 'mosquee'), tenue(etat, lundi, 'coran')].filter(v => v !== null);
  return axes.length === 0 ? null : axes.every(Boolean);
}

// Une semaine est complète après son dimanche, ou ce dimanche même si tout est renseigné.
export function semainesCompletes(etat, aujourdhui) {
  return Object.keys(etat.semaines).sort().filter(lundi => {
    if (estRamadan(etat.reglages, lundi)) return false;
    const dimanche = ajouterJours(lundi, 6);
    if (dimanche !== aujourdhui) return dimanche < aujourdhui;
    return Boolean(etat.coran[dimanche]) && etat.semaines[lundi].prieres.every(p => p.etat !== 'prevue');
  });
}

// Une semaine où tout était impossible est neutre : on prend la précédente.
export const deuxDernieres = (etat, lundis, axe) => lundis.filter(l => tenue(etat, l, axe) !== null).slice(-2);

export function discipline(etat, aujourdhui, axe) {
  const { prevu, tenu } = compter(etat, deuxDernieres(etat, semainesCompletes(etat, aujourdhui), axe), axe);
  return prevu === 0 ? null : tenu / prevu;
}

export const dernieresSemaines = (etat, aujourdhui, axe) => semainesCompletes(etat, aujourdhui)
  .map(lundi => tenue(etat, lundi, axe)).filter(v => v !== null).slice(-8);

export function constance(etat, aujourdhui, axe) {
  const resultats = dernieresSemaines(etat, aujourdhui, axe);
  return { tenues: resultats.filter(Boolean).length, total: resultats.length };
}

const debutLecture = ({ debut, lectureDepuis }) => (lectureDepuis > debut ? lectureDepuis : debut);

const pageAvant = (etat, limite) => Object.keys(etat.coran).sort()
  .filter(date => date >= debutLecture(etat.reglages) && date < limite && etat.coran[date].page)
  .map(date => etat.coran[date].page).at(-1) ?? (etat.reglages.pageDepart ?? 1) - 1;

export const position = etat => pageAvant(etat, '9999-12-31');

// Début des juz' 2 à 30 dans le mushaf de Médine (604 pages).
const JUZ = [22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402,
  422, 442, 462, 482, 502, 522, 542, 562, 582];

export function prochaineEtape(etat) {
  const { pagesTotal } = etat.reglages;
  const actuelle = position(etat);
  if (actuelle >= pagesTotal) return null;
  if (pagesTotal !== 604) return { juz: null, page: Math.min(pagesTotal, (Math.floor(actuelle / 20) + 1) * 20) };
  const i = JUZ.findIndex(debut => debut - 1 > actuelle);
  return i < 0 ? { juz: 30, page: 604 } : { juz: i + 1, page: JUZ[i] - 1 };
}

export function estimerFin(etat, aujourdhui) {
  const { pagesTotal } = etat.reglages;
  const debut = debutLecture(etat.reglages);
  if (ecartJours(debut, aujourdhui) < 14) return null;
  const ilYA4Semaines = ajouterJours(aujourdhui, -28);
  const base = ilYA4Semaines > debut ? ilYA4Semaines : debut;
  const actuelle = position(etat);
  const parJour = (actuelle - pageAvant(etat, base)) / ecartJours(base, aujourdhui);
  if (parJour <= 0 || actuelle >= pagesTotal) return null;
  return ajouterJours(aujourdhui, Math.ceil((pagesTotal - actuelle) / parJour));
}

export function relance(etat, aujourdhui) {
  if (estRamadan(etat.reglages, lundiDe(aujourdhui))) return { mosquee: null, coran: false };
  const prieres = Object.values(etat.semaines).flatMap(s => s.prieres)
    .sort((a, b) => a.date.localeCompare(b.date) || PRIERES.indexOf(a.priere) - PRIERES.indexOf(b.priere));
  const derniere = prieres.filter(p => p.date <= aujourdhui && ['faite', 'manquee'].includes(p.etat)).at(-1);
  const hier = ajouterJours(aujourdhui, -1);
  return {
    mosquee: derniere?.etat === 'manquee' && lundiDe(derniere.date) >= ajouterJours(lundiDe(aujourdhui), -7)
      ? { prochaine: prieres.find(p => p.date >= aujourdhui && p.etat === 'prevue') ?? null }
      : null,
    coran: hier >= etat.reglages.debut && !etat.coran[hier]?.impossible && !etat.coran[aujourdhui]?.impossible
      && minutesLe(etat, hier) < MINIMUM && minutesLe(etat, aujourdhui) < MINIMUM
  };
}
