import { ajouterJours } from './dates.js';
import { NOMS, estJoursLongs } from './modele.js';
import { estRamadan } from './semaines.js';

// Les horaires bougent : 4 semaines au plus, sans traverser le Ramadan ni un changement de saison.
export function periodeRappels(reglages, lundi) {
  let debut = lundi;
  while (estRamadan(reglages, debut)) debut = ajouterJours(debut, 7);
  let fin = debut;
  for (let i = 1; i < 4; i++) {
    const suivant = ajouterJours(debut, 7 * i);
    if (estRamadan(reglages, suivant) || estJoursLongs(reglages, suivant) !== estJoursLongs(reglages, debut)) break;
    fin = suivant;
  }
  return { debut, fin: ajouterJours(fin, 6) };
}

// Heures « flottantes » : le calendrier les lit dans le fuseau du téléphone.
export function genererIcs(plan, heures, { debut, fin }) {
  const limite = `${fin.replaceAll('-', '')}T235959`;
  const horodatage = `${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
  const evenements = plan.flatMap(({ jour, priere }) => {
    const veille = priere === 'fajr';
    const date = ajouterJours(debut, jour - 1 - (veille ? 1 : 0)).replaceAll('-', '');
    const titre = veille ? 'Demain : Fajr à la mosquée' : `${NOMS[priere]} à la mosquée`;
    return [
      'BEGIN:VEVENT',
      `UID:${jour}-${priere}@discipline-constance`,
      `DTSTAMP:${horodatage}`,
      `DTSTART:${date}T${heures[priere].replace(':', '')}00`,
      'DURATION:PT10M',
      `RRULE:FREQ=WEEKLY;UNTIL=${limite}`,
      `SUMMARY:${titre}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${titre}`,
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT'
    ];
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//discipline-constance//FR', ...evenements, 'END:VCALENDAR', '']
    .join('\r\n');
}
