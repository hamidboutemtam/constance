import { BORNES, PRIERES } from './modele.js';

const CLE = 'discipline-constance';
const objet = v => typeof v === 'object' && v !== null && !Array.isArray(v);
const date = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const objectifs = v => objet(v) && Object.entries(BORNES)
  .every(([cle, { min, max }]) => Number.isInteger(v[cle]) && v[cle] >= min && v[cle] <= max);

const ouNul = (v, test) => v === null || test(v);
const periode = v => objet(v) && date(v.debut) && date(v.fin);

const semaine = ([lundi, s]) => date(lundi) && objet(s) && objectifs(s.objectifs) && objectifs(s.objectifsDepart) && Number.isInteger(s.autres)
  && Array.isArray(s.prieres) && s.prieres.every(p => objet(p) && date(p.date) && PRIERES.includes(p.priere))
  && Array.isArray(s.actions) && s.actions.every(a => objet(a) && typeof a.texte === 'string');

const valide = e => objet(e) && e.version === 1
  && objet(e.reglages) && objectifs(e.reglages.objectifs)
  && Array.isArray(e.reglages.joursMosquee) && Array.isArray(e.reglages.isolees)
  && Number.isInteger(e.reglages.jourSecours) && Number.isInteger(e.reglages.pagesTotal)
  && periode(e.reglages.ramadan) && periode(e.reglages.joursLongs) && objet(e.reglages.joursLongs.choix)
  && ouNul(e.reglages.rythmeDepart, Number.isInteger) && ouNul(e.reglages.pageDepart, Number.isInteger)
  && ouNul(e.reglages.lectureDepuis, date) && date(e.reglages.debut)
  && objet(e.semaines) && Object.entries(e.semaines).every(semaine)
  && objet(e.coran) && Object.entries(e.coran).every(([d, c]) => date(d) && objet(c) && Number.isInteger(c.minutes))
  && Array.isArray(e.temoins) && e.temoins.every(t => objet(t) && date(t.date))
  && Array.isArray(e.actionsReportees)
  && ouNul(e.dernierBilan, date) && ouNul(e.cloture, date);

export function importer(texte) {
  let etat = null;
  try { etat = JSON.parse(texte); } catch { /* refusé juste après */ }
  if (!valide(etat)) throw new Error('Ce fichier n’est pas une sauvegarde valide. Tes données n’ont pas changé.');
  return etat;
}

export const exporter = etat => JSON.stringify(etat, null, 2);
export const brut = stockage => stockage.getItem(CLE);
export const charger = stockage => (brut(stockage) === null ? null : importer(brut(stockage)));
export const enregistrer = (stockage, etat) => stockage.setItem(CLE, JSON.stringify(etat));
