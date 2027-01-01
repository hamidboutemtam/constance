import { ajouterJours, jourSemaine, lundiDe } from './dates.js';

export const MINIMUM = 2;
export const PRIERES = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const NOMS = { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' };
export const JOURS = ['', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

export const BORNES = {
  joursMosquee: { min: 0, max: 7, saut: 2, nom: 'Jours mosquée par semaine' },
  prieresIsolees: { min: 0, max: 7, saut: 2, nom: 'Prières isolées en plus' },
  minutesCoran: { min: 2, max: 60, saut: 10, nom: 'Minutes de Coran par jour' },
  joursCoran: { min: 1, max: 7, saut: 2, nom: 'Jours de Coran par semaine' },
  bonnesActions: { min: 0, max: 3, saut: 2, nom: 'Bonnes actions par semaine' }
};

export function etatInitial(aujourdhui) {
  const debut = jourSemaine(aujourdhui) === 1 ? aujourdhui : ajouterJours(lundiDe(aujourdhui), 7);
  return {
    version: 1,
    reglages: {
      objectifs: { joursMosquee: 1, prieresIsolees: 0, minutesCoran: 10, joursCoran: 5, bonnesActions: 1 },
      joursMosquee: [3, 7],
      isolees: [],
      jourSecours: 7,
      ramadan: { debut: '2027-02-08', fin: '2027-03-09' },
      joursLongs: { debut: '2027-04-05', fin: '2027-09-30', choix: {} },
      rythmeDepart: null,
      pagesTotal: 604,
      pageDepart: null,
      lectureDepuis: null,
      debut
    },
    semaines: {},
    coran: {},
    temoins: [],
    actionsReportees: [],
    dernierBilan: null,
    cloture: null
  };
}

// D'avril à septembre, Fajr est très tôt et Isha très tard : une seule prière par jour de mosquée.
export const estJoursLongs = ({ joursLongs }, lundi) => lundi >= joursLongs.debut && lundi <= joursLongs.fin;

const ORDRE_JOURS = [7, 5, 6, 4, 2, 1, 3];
const ORDRE_PRIERES = ['isha', 'maghrib', 'asr', 'dhuhr', 'fajr'];

// Les choix de l'utilisateur d'abord, puis un ordre par défaut ; le jour de secours reste libre si possible.
export function planifier(objectifs, reglages, lundi) {
  const { joursMosquee, jourSecours, joursLongs } = reglages;
  const jours = [...new Set([...joursMosquee, ...ORDRE_JOURS.filter(j => j !== jourSecours), jourSecours])];
  const prieresDuJour = jour => (estJoursLongs(reglages, lundi) ? [joursLongs.choix[jour] ?? 'isha'] : ['fajr', 'isha']);
  const plan = jours.slice(0, objectifs.joursMosquee)
    .flatMap(jour => prieresDuJour(jour).map(priere => ({ jour, priere, isolee: false })));
  const total = plan.length + objectifs.prieresIsolees;
  const candidates = [
    ...reglages.isolees,
    ...ORDRE_PRIERES.flatMap(priere => jours.map(jour => ({ jour, priere })))
  ];
  for (const { jour, priere } of candidates) {
    if (plan.length >= total) break;
    if (!plan.some(p => p.jour === jour && p.priere === priere)) plan.push({ jour, priere, isolee: true });
  }
  return plan;
}
