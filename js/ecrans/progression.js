import { carte, choix, h, partager, pluriel } from '../dom.js';
import { ajouterJours, jourMois, lundiDe, libelle } from '../dates.js';
import { BORNES, JOURS, NOMS, PRIERES, estJoursLongs, planifier } from '../modele.js';
import {
  basculerJour, changerDebut, changerObjectif, changerReglage, enregistrerTemoin, grandSaut, recommencerLecture
} from '../semaines.js';
import { constance, dernieresSemaines, discipline, estimerFin, position, prochaineEtape, semainesCompletes, totalMosquee } from '../regles.js';
import { appliquerBilan, bilanDu, palierVoisin } from '../bilan.js';
import { exporter, importer } from '../stockage.js';
import { genererIcs, periodeRappels } from '../calendrier.js';
import { frise } from '../zellige.js';

const pourcent = part => (part === null ? 'pas encore de données' : `${Math.round(part * 100)} %`);
const optionsJours = JOURS.slice(1).map((nom, i) => [i + 1, nom]);
const optionsPrieres = PRIERES.map(p => [p, NOMS[p]]);
const HEURES = { fajr: '21:30', dhuhr: '12:30', asr: '15:00', maghrib: '17:00', isha: '18:30' };

const decrire = (axe, o) => axe === 'coran' ? `${o.minutesCoran} min par jour`
  : `${pluriel(o.joursMosquee, 'jour')} de mosquée, ${pluriel(o.prieresIsolees, 'prière')} en plus`;

const exporterSauvegarde = ctx =>
  partager(`sauvegarde-${ctx.aujourdhui}.json`, 'application/json', exporter(ctx.etat)).catch(e => ctx.signaler(e.message));

function carteBilan(ctx) {
  const bilan = bilanDu(ctx.etat, ctx.aujourdhui);
  if (!bilan) return null;
  const { reglages } = ctx.etat;
  const { objectifs } = reglages;
  const selections = {};
  const axes = [['mosquee', 'Mosquée'], ['coran', 'Coran']].map(([axe, nom]) => {
    const options = [['rester', `Rester : ${decrire(axe, objectifs)}`]];
    for (const [sens, verbe] of [['monter', 'Monter'], ['alleger', 'Alléger']]) {
      const palier = palierVoisin(reglages, axe, sens, bilan.cible);
      if (palier) options.push([sens, `${verbe} : ${decrire(axe, palier)}`]);
    }
    const { proposition, part } = bilan[axe];
    selections[axe] = proposition;
    return h('label', {}, `${nom} : ${pourcent(part)} du prévu tenu`,
      choix(options, proposition, { onchange: e => { selections[axe] = e.target.value; } }));
  });
  const aCompleter = Object.values(ctx.etat.semaines).flatMap(s => s.prieres)
    .filter(p => p.date < ctx.aujourdhui && p.etat === 'prevue').length;
  return carte('Bilan des 2 dernières semaines',
    aCompleter > 0 && h('p', {}, `${pluriel(aCompleter, 'prière')} à compléter dans Aujourd’hui avant de valider. Sans réponse, elles comptent comme manquées.`),
    bilan.coranACompleter.length > 0 && h('p', {},
      `Coran, ${pluriel(bilan.coranACompleter.length, 'jour')} sans saisie, dont ${libelle(bilan.coranACompleter.at(-1))}. Tu peux compléter dans Semaine.`),
    h('p', {}, 'L’option choisie est une proposition. Tu décides.'),
    axes,
    h('button', {
      type: 'button', class: 'principal',
      onclick: () => ctx.agir(() => appliquerBilan(ctx.etat, selections, ctx.aujourdhui))
    }, 'Valider le bilan'),
    h('p', { class: 'aide' }, 'Ensuite, recrée tes rappels : les horaires et tes jours ont pu changer.'),
    h('button', { type: 'button', onclick: () => exporterSauvegarde(ctx) }, 'Exporter une sauvegarde'));
}

function carteIndicateurs({ etat, aujourdhui }) {
  const semaines = axe => {
    const { tenues, total } = constance(etat, aujourdhui, axe);
    return total === 0 ? 'après ta première semaine' : `${pluriel(tenues, 'semaine')} sur ${total}`;
  };
  const resultats = dernieresSemaines(etat, aujourdhui, 'total');
  const cases = Array.from({ length: 8 }, (_, i) => ({ pleine: resultats[i] === true }));
  return carte('Discipline et constance',
    frise('constance', cases, `Constance : ${semaines('total')}`),
    h('p', { class: 'grand' }, resultats.length
      ? `Semaines tenues : ${resultats.filter(Boolean).length} sur ${resultats.length}`
      : 'Chaque semaine tenue pose une étoile'),
    h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', { scope: 'col' }, 'Discipline'), h('th', { scope: 'col' }, 'Constance'))),
      h('tbody', {}, [['mosquee', 'Mosquée'], ['coran', 'Coran']].map(([axe, nom]) => h('tr', {},
        h('th', { scope: 'row' }, nom),
        h('td', {}, pourcent(discipline(etat, aujourdhui, axe))),
        h('td', {}, semaines(axe)))))),
    h('p', { class: 'aide' }, 'Discipline : ce que tu tiens du prévu, sur 2 semaines. Constance : les semaines tenues, sur 8.'));
}

function carteTotal({ etat, aujourdhui }) {
  const lundis = semainesCompletes(etat, aujourdhui).slice(-4);
  if (lundis.length === 0) return null;
  const nombre = n => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  const moyenne = lundis.reduce((n, l) => n + totalMosquee(etat, l), 0) / lundis.length;
  const { rythmeDepart } = etat.reglages;
  return carte('Toutes tes prières à la mosquée',
    h('p', { class: 'grand' }, `${nombre(moyenne)} par semaine en moyenne`),
    rythmeDepart !== null && h('p', {}, `Avant le plan : ${rythmeDepart} par semaine.`),
    h('ul', {}, lundis.map(l => h('li', {}, h('span', {}, `Semaine du ${jourMois(l)}`), h('span', {}, String(totalMosquee(etat, l)))))),
    h('p', { class: 'aide' }, 'Hors Jumu’a. Prévues et autres réunies, sur 4 semaines au plus. Sans effet sur tes paliers.'));
}

function carteCoran(ctx) {
  const { etat, aujourdhui } = ctx;
  const page = position(etat);
  const { pagesTotal } = etat.reglages;
  const fin = estimerFin(etat, aujourdhui);
  const etape = prochaineEtape(etat);
  const champ = (max = 999) => h('input', { type: 'number', inputmode: 'numeric', min: 0, max, value: 0 });
  const [min, sec, hesitations] = [champ(120), champ(59), champ()];
  return carte('Coran',
    h('p', {}, `Page ${page} sur ${pagesTotal}`),
    pagesTotal === 604 && frise('juz', Array.from({ length: 30 }, (_, i) => ({
      pleine: !etape || i + 1 < etape.juz, courante: i + 1 === etape?.juz
    })), `${etape ? etape.juz - 1 : 30} juz’ sur 30 derrière toi`, 10),
    h('progress', { max: pagesTotal, value: page, 'aria-label': 'Avancée dans le Coran' }),
    etape
      ? h('p', {}, `Prochaine étape : ${etape.juz ? `fin du juz’ ${etape.juz}, ` : ''}page ${etape.page}.`)
      : h('button', {
        type: 'button', onclick: () => ctx.agir(() => recommencerLecture(etat, aujourdhui))
      }, 'Lecture terminée : recommencer demain à la page 1'),
    h('p', { class: 'aide' }, 'À 10 minutes par jour, une lecture complète prend environ 1 à 2 ans. Vise d’abord l’étape suivante.'),
    fin && h('p', {}, `À ton rythme actuel, tu atteindrais la page ${pagesTotal} vers le ${libelle(fin)} ${fin.slice(0, 4)}. C’est une estimation, pas une échéance.`),
    h('h3', {}, 'Page témoin'),
    h('p', { class: 'aide' }, 'Toutes les 2 semaines, lis la même page à voix haute. Cherche l’aisance, pas la vitesse.'),
    etat.temoins.length > 0 && h('ul', {}, etat.temoins.map(t => h('li', {},
      `${libelle(t.date)} : ${Math.floor(t.secondes / 60)} min ${t.secondes % 60} s, ${pluriel(t.hesitations, 'hésitation')}`))),
    h('div', { class: 'champs' }, h('label', {}, 'Minutes', min), h('label', {}, 'Secondes', sec), h('label', {}, 'Hésitations', hesitations)),
    h('button', {
      type: 'button',
      onclick: () => ctx.agir(() => enregistrerTemoin(etat, {
        date: aujourdhui, secondes: Number(min.value) * 60 + Number(sec.value), hesitations: Number(hesitations.value)
      }))
    }, 'Ajouter ce test'));
}

function curseur(ctx, cle) {
  const { min, max, nom } = BORNES[cle];
  const valeur = ctx.etat.reglages.objectifs[cle];
  const sortie = h('output', {}, String(valeur));
  return h('label', { class: 'curseur' }, h('span', {}, nom, ' : ', sortie), h('input', {
    type: 'range', min, max, step: 1, value: valeur,
    oninput: e => { sortie.textContent = e.target.value; },
    onchange: e => {
      const nouveau = Number(e.target.value);
      const retire = ['joursMosquee', 'prieresIsolees'].includes(cle) && nouveau < valeur;
      if (retire && !confirm('Retirer des prières encore prévues cette semaine ? Tu peux annuler en remontant le curseur.')) {
        ctx.agir(() => {});
        return;
      }
      ctx.agir(() => changerObjectif(ctx.etat, cle, nouveau, ctx.aujourdhui));
      if (grandSaut(cle, valeur, nouveau)) ctx.signaler('C’est un grand saut. Une petite hausse se tient mieux dans la durée.');
    }
  }));
}

function carteReglages(ctx) {
  const { etat, aujourdhui } = ctx;
  const { reglages } = etat;
  const { joursMosquee: nombreJours, prieresIsolees } = reglages.objectifs;
  const regler = (cle, valeur) => ctx.agir(() => changerReglage(etat, cle, valeur, aujourdhui));
  const prochain = ajouterJours(lundiDe(aujourdhui), 7);
  const isolees = planifier(reglages.objectifs, reglages, prochain).filter(p => p.isolee)
    .map(({ jour, priere }) => ({ jour, priere }));
  const { joursLongs } = reglages;
  const dateJoursLongs = (cle, nom) => h('label', {}, nom, h('input', {
    type: 'date', value: joursLongs[cle],
    onchange: e => regler('joursLongs', { ...joursLongs, [cle]: e.target.value })
  }));
  const changerIsolee = (i, modif) => regler('isolees', isolees.map((p, k) => (k === i ? { ...p, ...modif } : p)));
  const dateRamadan = (cle, nom) => h('label', {}, nom, h('input', {
    type: 'date', value: reglages.ramadan[cle],
    onchange: e => regler('ramadan', { ...reglages.ramadan, [cle]: e.target.value })
  }));
  return carte('Objectifs et réglages',
    h('p', { class: 'aide' }, 'Baisser s’applique tout de suite. Monter s’applique lundi prochain.'),
    Object.keys(BORNES).map(cle => curseur(ctx, cle)),
    h('h3', {}, 'Mes jours de mosquée'),
    h('div', { class: 'jours' }, optionsJours.map(([jour, nom]) => h('button', {
      type: 'button', 'aria-label': nom,
      'aria-pressed': String(reglages.joursMosquee.slice(0, nombreJours).includes(jour)),
      onclick: () => ctx.agir(() => basculerJour(etat, jour, aujourdhui))
    }, nom.slice(0, 3)))),
    h('p', { class: 'aide' }, 'Un changement de jour vaut à partir de la semaine suivante.'),
    prieresIsolees > 0 && h('h3', {}, 'Mes prières isolées'),
    isolees.map((p, i) => h('div', { class: 'champs' },
      h('label', {}, 'Jour', choix(optionsJours, p.jour, { onchange: e => changerIsolee(i, { jour: Number(e.target.value) }) })),
      h('label', {}, 'Prière', choix(optionsPrieres, p.priere, { onchange: e => changerIsolee(i, { priere: e.target.value }) })))),
    h('h3', {}, 'Jours longs'),
    h('p', { class: 'aide' }, 'Fajr est très tôt et Isha très tard : une seule prière par jour de mosquée pendant cette période.'),
    h('div', { class: 'champs' }, dateJoursLongs('debut', 'Du'), dateJoursLongs('fin', 'Au')),
    h('div', { class: 'champs' }, reglages.joursMosquee.slice(0, nombreJours).map(jour => h('label', {}, JOURS[jour],
      choix(optionsPrieres, joursLongs.choix[jour] ?? 'isha', {
        onchange: e => regler('joursLongs', { ...joursLongs, choix: { ...joursLongs.choix, [jour]: e.target.value } })
      })))),
    h('label', {}, 'Jour de secours', choix(optionsJours, reglages.jourSecours, { onchange: e => regler('jourSecours', Number(e.target.value)) })),
    h('div', { class: 'champs' }, dateRamadan('debut', 'Début du Ramadan'), dateRamadan('fin', 'Fin du Ramadan')),
    h('label', {}, 'Avant le plan, prières par semaine à la mosquée, hors Jumu’a', h('input', {
      type: 'number', inputmode: 'numeric', min: 0, max: 35, value: reglages.rythmeDepart ?? '',
      onchange: e => regler('rythmeDepart', e.target.value === '' ? null : Number(e.target.value))
    })),
    h('label', {}, 'Pages de mon mushaf', h('input', {
      type: 'number', inputmode: 'numeric', min: 1, max: 2000, value: reglages.pagesTotal,
      onchange: e => regler('pagesTotal', Number(e.target.value))
    })),
    !etat.dernierBilan && h('label', {}, 'Début du plan (ramené au lundi)', h('input', {
      type: 'date', value: reglages.debut, onchange: e => ctx.agir(() => changerDebut(etat, e.target.value))
    })));
}

function carteRappels(ctx) {
  const { reglages } = ctx.etat;
  const lundi = [lundiDe(ctx.aujourdhui), reglages.debut].sort().at(-1);
  const periode = periodeRappels(reglages, lundi);
  const plan = planifier(reglages.objectifs, reglages, periode.debut);
  const prieres = PRIERES.filter(p => plan.some(c => c.priere === p));
  if (prieres.length === 0) return null;
  const champs = prieres.map(p => [p, h('input', { type: 'time', value: HEURES[p], required: true })]);
  return carte('Rappels dans mon calendrier',
    h('p', {}, `Du ${libelle(periode.debut)} au ${libelle(periode.fin)}. Recrée-les ensuite : les horaires auront changé.`),
    estJoursLongs(reglages, periode.debut) && h('p', { class: 'aide' }, 'Jours longs : une seule prière par jour de mosquée.'),
    h('p', { class: 'aide' }, 'Importe le fichier dans un calendrier dédié. Avant d’en importer un nouveau, supprime l’ancien calendrier.'),
    h('div', { class: 'champs' }, champs.map(([p, champ]) =>
      h('label', {}, p === 'fajr' ? 'Fajr, la veille à' : `${NOMS[p]}, le jour même à`, champ))),
    h('button', {
      type: 'button',
      onclick: () => {
        const heures = Object.fromEntries(champs.map(([p, champ]) => [p, champ.value]));
        if (Object.values(heures).some(v => !v)) return ctx.signaler('Choisis une heure pour chaque rappel.');
        return partager('rappels-mosquee.ics', 'text/calendar', genererIcs(plan, heures, periode)).catch(e => ctx.signaler(e.message));
      }
    }, 'Créer les rappels'));
}

export const champImport = ctx => h('label', {}, 'Importer une sauvegarde', h('input', {
  type: 'file', accept: '.json,application/json',
  onchange: async e => {
    const [fichier] = e.target.files;
    if (!fichier) return;
    try {
      const etat = importer(await fichier.text());
      if (confirm('Remplacer toutes les données actuelles par cette sauvegarde ?')) ctx.remplacer(etat);
    } catch (erreur) {
      ctx.signaler(erreur.message);
    }
  }
}));

export const afficher = ctx => [
  h('h1', {}, 'Progression'),
  carteBilan(ctx),
  carteIndicateurs(ctx),
  carteTotal(ctx),
  carteCoran(ctx),
  carteReglages(ctx),
  carteRappels(ctx),
  carte('Mes données',
    h('p', {}, 'Elles restent sur ce téléphone. Supprimer l’application les efface : exporte-les de temps en temps.'),
    h('button', { type: 'button', onclick: () => exporterSauvegarde(ctx) }, 'Exporter une sauvegarde'),
    champImport(ctx))
].filter(Boolean);
