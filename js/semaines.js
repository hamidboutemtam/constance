import { ajouterJours, jourSemaine, lundiDe } from './dates.js';
import { BORNES, PRIERES, planifier } from './modele.js';

const exiger = (condition, message) => { if (!condition) throw new Error(message); };
const entier = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const dateValide = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));

export const estRamadan = ({ ramadan }, lundi) =>
  lundi <= ramadan.fin && ajouterJours(lundi, 6) >= ramadan.debut;

export const modifiable = (etat, lundi) => !etat.cloture || lundi > etat.cloture;

function semaineModifiable(etat, lundi) {
  const semaine = etat.semaines[lundi];
  exiger(semaine, 'Cette semaine ne fait pas partie du plan.');
  exiger(modifiable(etat, lundi), 'Cette semaine est close : son bilan est déjà fait.');
  return semaine;
}

function prieresPrevues(etat, lundi, objectifs) {
  if (estRamadan(etat.reglages, lundi)) return [];
  const plan = planifier(objectifs, etat.reglages, lundi);
  // Un jour attribué par défaut devient un choix, pour ne pas bouger si le secours change.
  const jours = [...new Set(plan.filter(p => !p.isolee).map(p => p.jour))];
  if (jours.length > etat.reglages.joursMosquee.length) etat.reglages.joursMosquee = jours;
  return plan.map(({ jour, priere }) => {
    const date = ajouterJours(lundi, jour - 1);
    return { id: `${date}-${priere}`, date, priere, etat: 'prevue' };
  });
}

function creerSemaine(etat, lundi) {
  const objectifs = { ...etat.reglages.objectifs };
  etat.semaines[lundi] = {
    objectifs,
    objectifsDepart: { ...objectifs },
    prieres: prieresPrevues(etat, lundi, objectifs),
    autres: 0,
    actions: etat.actionsReportees.splice(0).map(texte => ({ texte, faite: false }))
  };
}

export function assurerSemaines(etat, aujourdhui) {
  // Une semaine dont le bilan est fait reste modifiable jusqu'au dimanche soir.
  if (etat.dernierBilan && ajouterJours(etat.dernierBilan, 6) < aujourdhui) etat.cloture = etat.dernierBilan;
  const fin = ajouterJours(lundiDe(aujourdhui), jourSemaine(aujourdhui) === 7 ? 7 : 0);
  for (let lundi = etat.reglages.debut; lundi <= fin; lundi = ajouterJours(lundi, 7)) {
    if (!etat.semaines[lundi]) creerSemaine(etat, lundi);
  }
}

// Aligne une semaine sur ses objectifs, sans perdre une saisie, un déplacement ou un jour passé.
function ajusterSemaine(etat, lundi, aujourdhui) {
  const semaine = etat.semaines[lundi];
  const cible = prieresPrevues(etat, lundi, semaine.objectifs);
  const gardees = semaine.prieres.filter(p => p.etat !== 'prevue' || p.date < aujourdhui || cible.some(c => c.id === p.id));
  const ajoutees = cible.filter(c => c.date >= aujourdhui
    && !gardees.some(p => p.id === c.id || (p.date === c.date && p.priere === c.priere)));
  semaine.prieres = [...gardees, ...ajoutees];
}

export function appliquerObjectifs(etat, lundi, aujourdhui) {
  const semaine = etat.semaines[lundi];
  if (!semaine) return;
  semaine.objectifs = { ...etat.reglages.objectifs };
  semaine.objectifsDepart = { ...semaine.objectifs };
  ajusterSemaine(etat, lundi, aujourdhui);
}

const ajusterSuivante = (etat, aujourdhui) =>
  appliquerObjectifs(etat, ajouterJours(lundiDe(aujourdhui), 7), aujourdhui);

// Le secours est pris dès qu'une prière y est prévue d'avance, même isolée.
export function secoursPris(etat, lundi) {
  const prevues = etat.semaines[lundi].prieres.filter(p => !p.deplacee);
  const jours = new Set(prevues.map(p => jourSemaine(p.date)));
  return jours.size < 7 && jours.has(etat.reglages.jourSecours);
}

export function marquer(etat, lundi, id, nouvelEtat) {
  const priere = semaineModifiable(etat, lundi).prieres.find(p => p.id === id);
  exiger(priere, 'Prière introuvable.');
  exiger(['prevue', 'faite', 'manquee', 'impossible'].includes(nouvelEtat), 'État inconnu.');
  priere.etat = nouvelEtat;
}

export function deplacer(etat, lundi, id, date, priere) {
  const { prieres } = semaineModifiable(etat, lundi);
  const cible = prieres.find(p => p.id === id);
  exiger(cible, 'Prière introuvable.');
  exiger(PRIERES.includes(priere), 'Prière inconnue.');
  exiger(dateValide(date) && lundiDe(date) === lundi, 'Choisis un jour de la même semaine.');
  exiger(!prieres.some(p => p.date === date && p.priere === priere), 'Cette prière est déjà prévue ce jour-là.');
  Object.assign(cible, { date, priere, etat: 'prevue', deplacee: true });
}

export function ajouterFaite(etat, lundi, date, priere) {
  const { prieres } = semaineModifiable(etat, lundi);
  exiger(estRamadan(etat.reglages, lundi), 'Le suivi libre est réservé au Ramadan.');
  exiger(PRIERES.includes(priere) && lundiDe(date) === lundi, 'Créneau invalide.');
  exiger(!prieres.some(p => p.date === date && p.priere === priere), 'Cette prière est déjà notée.');
  prieres.push({ id: `${date}-${priere}`, date, priere, etat: 'faite' });
}

export function changerAutres(etat, lundi, ecart) {
  const semaine = semaineModifiable(etat, lundi);
  exiger(entier(semaine.autres + ecart, 0, 35), 'Nombre de prières invalide.');
  semaine.autres += ecart;
}

export function enregistrerCoran(etat, date, { minutes, page }) {
  semaineModifiable(etat, lundiDe(date));
  exiger(entier(minutes, 0, 600), 'Indique un nombre de minutes entre 0 et 600.');
  exiger(page === null || entier(page, 1, etat.reglages.pagesTotal), `La page doit être entre 1 et ${etat.reglages.pagesTotal}.`);
  etat.coran[date] = { minutes, page };
}

export function marquerCoranImpossible(etat, date) {
  semaineModifiable(etat, lundiDe(date));
  etat.coran[date] = { minutes: 0, page: etat.coran[date]?.page ?? null, impossible: true };
}

// Après une lecture complète. Les pages déjà notées restent dans l'historique.
export function recommencerLecture(etat, aujourdhui) {
  etat.reglages.lectureDepuis = ajouterJours(aujourdhui, 1);
  etat.reglages.pageDepart = 1;
}

export function enregistrerTemoin(etat, { date, secondes, hesitations }) {
  exiger(entier(secondes, 1, 7200), 'Indique la durée de ta lecture.');
  exiger(entier(hesitations, 0, 999), 'Indique un nombre d’hésitations valide.');
  etat.temoins.push({ date, secondes, hesitations });
}

export function choisirAction(etat, lundi, texte) {
  const semaine = semaineModifiable(etat, lundi);
  const propre = texte.trim();
  exiger(propre, 'Écris ta bonne action.');
  exiger(semaine.actions.length < semaine.objectifs.bonnesActions, 'Ta semaine a déjà ses bonnes actions.');
  semaine.actions.push({ texte: propre, faite: false });
}

export function cocherAction(etat, lundi, i, faite) {
  semaineModifiable(etat, lundi).actions[i].faite = faite;
}

export function reporterAction(etat, lundi, i) {
  const [action] = semaineModifiable(etat, lundi).actions.splice(i, 1);
  const suivante = etat.semaines[ajouterJours(lundi, 7)];
  if (suivante) suivante.actions.push({ texte: action.texte, faite: false });
  else etat.actionsReportees.push(action.texte);
}

export const grandSaut = (cle, ancien, nouveau) => nouveau - ancien > BORNES[cle].saut;

export function changerObjectif(etat, cle, valeur, aujourdhui) {
  exiger(BORNES[cle] && entier(valeur, BORNES[cle].min, BORNES[cle].max), 'Valeur hors limites.');
  etat.reglages.objectifs[cle] = valeur;
  const lundi = lundiDe(aujourdhui);
  const semaine = etat.semaines[lundi];
  if (semaine && modifiable(etat, lundi)) {
    // Remonter dans la semaine ne dépasse pas sa valeur de départ, mais annule une baisse.
    semaine.objectifs[cle] = Math.min(valeur, semaine.objectifsDepart[cle]);
    ajusterSemaine(etat, lundi, aujourdhui);
  }
  ajusterSuivante(etat, aujourdhui);
}

export function basculerJour(etat, jour, aujourdhui) {
  const { reglages } = etat;
  const nombre = reglages.objectifs.joursMosquee;
  exiger(nombre > 0, 'Monte d’abord le nombre de jours mosquée.');
  const actifs = reglages.joursMosquee.slice(0, nombre);
  const suivants = reglages.joursMosquee.slice(nombre).filter(j => j !== jour);
  reglages.joursMosquee = actifs.includes(jour)
    ? [...actifs.filter(j => j !== jour), ...suivants]
    : [...[...actifs, jour].slice(-nombre), ...suivants];
  ajusterSuivante(etat, aujourdhui);
}

const VALIDATIONS = {
  jourSecours: v => entier(v, 1, 7),
  isolees: v => v.every(({ jour, priere }) => entier(jour, 1, 7) && PRIERES.includes(priere)),
  ramadan: v => dateValide(v.debut) && dateValide(v.fin) && v.debut <= v.fin,
  joursLongs: v => dateValide(v.debut) && dateValide(v.fin) && v.debut <= v.fin
    && Object.values(v.choix).every(p => PRIERES.includes(p)),
  rythmeDepart: v => v === null || entier(v, 0, 35),
  pagesTotal: v => entier(v, 1, 2000),
  pageDepart: v => entier(v, 1, 2000)
};

export function changerReglage(etat, cle, valeur, aujourdhui) {
  exiger(VALIDATIONS[cle]?.(valeur), 'Réglage invalide.');
  etat.reglages[cle] = valeur;
  const lundi = lundiDe(aujourdhui);
  if (cle === 'ramadan' && etat.semaines[lundi] && modifiable(etat, lundi)) ajusterSemaine(etat, lundi, aujourdhui);
  ajusterSuivante(etat, aujourdhui);
}

export function changerDebut(etat, date) {
  exiger(dateValide(date), 'Date invalide.');
  exiger(!etat.dernierBilan, 'Le début ne change plus après le premier bilan.');
  const debut = lundiDe(date);
  for (const lundi of Object.keys(etat.semaines)) if (lundi < debut) delete etat.semaines[lundi];
  etat.reglages.debut = debut;
}
