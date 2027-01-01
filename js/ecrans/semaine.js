import { carte, choix, h } from '../dom.js';
import { ajouterJours, jourMois, jourSemaine, libelle, lundiDe } from '../dates.js';
import { JOURS, NOMS, PRIERES } from '../modele.js';
import { ajouterFaite, choisirAction, deplacer, enregistrerCoran, estRamadan, modifiable, secoursPris } from '../semaines.js';
import { proposerIdees } from '../idees.js';
import { compteurAutres, friseSemaine, lignePriere, listeActions } from './commun.js';

const optionsJours = JOURS.slice(1).map((nom, i) => [i + 1, nom]);
const optionsPrieres = PRIERES.map(p => [p, NOMS[p]]);

function formulaireCreneau(titre, jour, priere, libelleBouton, action) {
  const choixJour = choix(optionsJours, jour);
  const choixPriere = choix(optionsPrieres, priere);
  return carte(titre,
    h('div', { class: 'champs' }, h('label', {}, 'Jour', choixJour), h('label', {}, 'Prière', choixPriere)),
    h('button', {
      type: 'button', class: 'principal', onclick: () => action(Number(choixJour.value), choixPriere.value)
    }, libelleBouton));
}

function carteDeplacement(ctx, lundi, semaine) {
  const priere = semaine.prieres.find(p => p.id === ctx.vue.deplacement);
  if (!priere) return null;
  const { jourSecours } = ctx.etat.reglages;
  // Le secours d'abord, sinon le prochain jour libre de la semaine.
  const jours = [jourSecours, 1, 2, 3, 4, 5, 6, 7];
  const libre = jours.find(j => {
    const date = ajouterJours(lundi, j - 1);
    return date >= ctx.aujourdhui && !semaine.prieres.some(p => p.date === date && p.priere === priere.priere);
  });
  return formulaireCreneau(`Déplacer ${NOMS[priere.priere]}, ${libelle(priere.date)}`,
    libre ?? jourSemaine(priere.date), priere.priere, 'Déplacer',
    (jour, nouvelle) => ctx.agir(() => {
      deplacer(ctx.etat, lundi, priere.id, ajouterJours(lundi, jour - 1), nouvelle);
      ctx.vue.deplacement = null;
    }));
}

function carteActions(ctx, lundi, semaine) {
  const reste = semaine.objectifs.bonnesActions - semaine.actions.length;
  if (reste <= 0 && semaine.actions.length === 0) return null;
  const libre = h('input', { type: 'text', maxlength: 120, placeholder: 'Ou écris la tienne' });
  const choisir = texte => ctx.agir(() => choisirAction(ctx.etat, lundi, texte));
  return carte('Bonne action', listeActions(ctx, lundi),
    reste > 0 && modifiable(ctx.etat, lundi) && h('div', { class: 'pile' },
      proposerIdees(lundi, ctx.vue.decalage)
        .map(idee => h('button', { type: 'button', onclick: () => choisir(idee) }, idee)),
      h('button', {
        type: 'button', class: 'discret', onclick: () => ctx.agir(() => { ctx.vue.decalage += 1; })
      }, 'Autres idées'),
      h('label', {}, 'Mon idée', libre),
      h('button', { type: 'button', onclick: () => choisir(libre.value) }, 'Choisir mon idée')));
}

function jour(ctx, semaine, date) {
  const { etat, aujourdhui } = ctx;
  const prieres = semaine.prieres.filter(p => p.date === date);
  return h('div', { class: 'jour' },
    h('h3', {}, libelle(date)),
    prieres.map(p => lignePriere(ctx, p)),
    date <= aujourdhui && h('label', { class: 'ligne' }, 'Minutes de Coran', h('input', {
      type: 'number', inputmode: 'numeric', min: 0, max: 600, value: etat.coran[date]?.minutes ?? '',
      disabled: !modifiable(etat, lundiDe(date)),
      onchange: e => ctx.agir(() => enregistrerCoran(etat, date, {
        minutes: Number(e.target.value), page: etat.coran[date]?.page ?? null
      }))
    })));
}

export function afficher(ctx) {
  const { etat, aujourdhui } = ctx;
  const enCours = lundiDe(aujourdhui);
  const lundi = ctx.vue.lundi ?? (etat.semaines[enCours] ? enCours : etat.reglages.debut);
  const semaine = etat.semaines[lundi];
  if (!semaine) {
    return [h('h1', {}, 'Semaine'), carte('Bientôt', h('p', {}, `Ta première semaine commence le ${libelle(lundi)}.`))];
  }
  const navigation = [[-7, 'Précédente'], [7, 'Suivante']].map(([ecart, nom]) => {
    const cible = ajouterJours(lundi, ecart);
    return h('button', {
      type: 'button', disabled: !etat.semaines[cible], onclick: () => ctx.aller('semaine', { lundi: cible })
    }, nom);
  });
  const ramadan = estRamadan(etat.reglages, lundi);
  return [
    h('h1', {}, `Semaine du ${jourMois(lundi)}`),
    friseSemaine(ctx, lundi),
    h('div', { class: 'segments deux' }, navigation),
    !modifiable(etat, lundi) && h('p', {}, 'Cette semaine est close : son bilan est fait.'),
    modifiable(etat, lundi) && !ramadan && secoursPris(etat, lundi) && carte('Jour de secours',
      h('p', {}, `${JOURS[etat.reglages.jourSecours]} a déjà une prière prévue. Choisis un autre jour de secours.`),
      h('button', { type: 'button', onclick: () => ctx.aller('progression') }, 'Ouvrir les réglages')),
    carteDeplacement(ctx, lundi, semaine),
    carteActions(ctx, lundi, semaine),
    ramadan && modifiable(etat, lundi) && formulaireCreneau('Ramadan : noter une prière à la mosquée',
      lundi === enCours ? jourSemaine(aujourdhui) : 1, 'isha', 'Noter',
      (numero, priere) => ctx.agir(() => ajouterFaite(etat, lundi, ajouterJours(lundi, numero - 1), priere))),
    carte('En plus du prévu', compteurAutres(ctx, lundi)),
    carte('Jour par jour', [0, 1, 2, 3, 4, 5, 6].map(j => jour(ctx, semaine, ajouterJours(lundi, j))))
  ].filter(Boolean);
}
