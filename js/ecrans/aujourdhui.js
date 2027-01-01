import { carte, h } from '../dom.js';
import { ajouterJours, jourSemaine, libelle, lundiDe, morceaux } from '../dates.js';
import { JOURS, MINIMUM, NOMS } from '../modele.js';
import { changerReglage, enregistrerCoran, estRamadan, marquerCoranImpossible, modifiable } from '../semaines.js';
import { position, prochaineEtape, relance } from '../regles.js';
import { bilanDu } from '../bilan.js';
import { portail } from '../zellige.js';
import { compteurAutres, friseSemaine, lignePriere, listeActions } from './commun.js';

function carteRelance(ctx) {
  const { mosquee, coran } = relance(ctx.etat, ctx.aujourdhui);
  if (!mosquee && !coran) return null;
  const { prochaine } = mosquee ?? {};
  return carte('La prochaine occasion',
    coran && h('p', {}, `Aujourd’hui, ${MINIMUM} minutes de Coran suffisent.`),
    mosquee && h('p', {}, prochaine
      ? `${NOMS[prochaine.priere]} à la mosquée, ${libelle(prochaine.date)}.`
      : `Tu peux déplacer une prière à ton jour de secours : ${JOURS[ctx.etat.reglages.jourSecours].toLowerCase()}.`));
}

function carteDepart(ctx) {
  const { etat, aujourdhui } = ctx;
  if (etat.reglages.pageDepart !== null) return null;
  const page = h('input', { type: 'number', inputmode: 'numeric', min: 1, max: etat.reglages.pagesTotal, value: 1 });
  return carte('À quelle page commences-tu le Coran ?',
    h('label', {}, 'Première page à lire', page),
    h('button', {
      type: 'button', class: 'principal',
      onclick: () => ctx.agir(() => changerReglage(etat, 'pageDepart', Number(page.value), aujourdhui))
    }, 'Commencer ici'));
}

function carteCoran(ctx, objectif) {
  const { etat, aujourdhui } = ctx;
  const jour = etat.coran[aujourdhui];
  const ecoute = Math.ceil(objectif / 4);
  const minutes = h('input', { type: 'number', inputmode: 'numeric', min: 0, max: 600, value: jour?.minutes ?? '' });
  const page = h('input', {
    type: 'number', inputmode: 'numeric', min: 1, max: etat.reglages.pagesTotal,
    value: jour?.page ?? '', placeholder: position(etat) || ''
  });
  const ouvert = modifiable(etat, lundiDe(aujourdhui));
  const etape = prochaineEtape(etat);
  return carte('Coran',
    h('p', {}, objectif > MINIMUM
      ? `Après Fajr, ${objectif} min : ${ecoute} d’écoute, ${objectif - ecoute} de lecture à voix haute. Au minimum, ${MINIMUM} min.`
      : `Après Fajr, ${objectif} min de lecture à voix haute.`),
    etape && h('p', { class: 'aide' }, etape.juz
      ? `Prochaine étape : finir le juz’ ${etape.juz}, page ${etape.page}.`
      : `Prochaine étape : page ${etape.page}.`),
    h('div', { class: 'champs' }, h('label', {}, 'Minutes lues', minutes), h('label', {}, 'Page atteinte', page)),
    h('button', {
      type: 'button', class: 'principal', disabled: !ouvert,
      onclick: () => ctx.agir(() => enregistrerCoran(etat, aujourdhui, {
        minutes: Number(minutes.value), page: page.value === '' ? null : Number(page.value)
      }))
    }, 'Enregistrer'),
    h('div', { class: 'segments' },
      h('button', {
        type: 'button', disabled: !ouvert, 'aria-pressed': String((jour?.minutes ?? 0) >= MINIMUM),
        onclick: () => ctx.agir(() => enregistrerCoran(etat, aujourdhui, {
          minutes: Math.max(MINIMUM, jour?.minutes ?? 0), page: jour?.page ?? null
        }))
      }, 'Minimum fait'),
      h('button', {
        type: 'button', disabled: !ouvert, 'aria-pressed': String(Boolean(jour) && !jour.impossible && jour.minutes === 0),
        onclick: () => ctx.agir(() => enregistrerCoran(etat, aujourdhui, { minutes: 0, page: jour?.page ?? null }))
      }, 'Pas lu'),
      h('button', {
        type: 'button', disabled: !ouvert, 'aria-pressed': String(Boolean(jour?.impossible)),
        onclick: () => ctx.agir(() => marquerCoranImpossible(etat, aujourdhui))
      }, 'Impossible')));
}

export function afficher(ctx) {
  const { etat, aujourdhui } = ctx;
  const lundi = lundiDe(aujourdhui);
  const semaine = etat.semaines[lundi];
  const titre = h('div', { class: 'facade' }, portail(...morceaux(aujourdhui)), semaine && friseSemaine(ctx, lundi));
  if (!semaine) {
    return [titre, carte('Bientôt', h('p', {}, `Ton plan commence le ${libelle(etat.reglages.debut)}.`)), carteDepart(ctx)]
      .filter(Boolean);
  }
  const duJour = semaine.prieres.filter(p => p.date === aujourdhui);
  const aCompleter = Object.keys(etat.semaines).filter(l => modifiable(etat, l))
    .flatMap(l => etat.semaines[l].prieres).filter(p => p.date < aujourdhui && p.etat === 'prevue');
  const repos = estRamadan(etat.reglages, lundi)
    ? 'Ramadan : suivi libre. Note tes prières dans Semaine, si tu veux.'
    : 'Rien de prévu à la mosquée aujourd’hui.';
  const bilan = bilanDu(etat, aujourdhui);
  return [
    titre,
    carteDepart(ctx),
    bilan && carte('Ton bilan est prêt', h('button', {
      type: 'button', class: 'principal', onclick: () => ctx.aller('progression')
    }, 'Voir le bilan')),
    jourSemaine(aujourdhui) === 7 && !bilan && carte('Prépare ta semaine',
      h('p', {}, 'Vérifie tes prières prévues et choisis ta bonne action.'),
      h('button', {
        type: 'button', onclick: () => ctx.aller('semaine', { lundi: ajouterJours(lundi, 7) })
      }, 'Voir la semaine suivante')),
    carteRelance(ctx),
    carte('Mosquée', duJour.length ? duJour.map(p => lignePriere(ctx, p)) : h('p', {}, repos), compteurAutres(ctx, lundi)),
    carteCoran(ctx, semaine.objectifs.minutesCoran),
    semaine.objectifs.bonnesActions + semaine.actions.length > 0 && carte('Bonne action',
      semaine.actions.length ? listeActions(ctx, lundi) : h('button', {
        type: 'button', onclick: () => ctx.aller('semaine')
      }, 'Choisir ma bonne action')),
    aCompleter.length > 0 && carte('À compléter', aCompleter.map(p => lignePriere(ctx, p, libelle(p.date))))
  ].filter(Boolean);
}
