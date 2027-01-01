import { h } from '../dom.js';
import { ajouterJours, libelle, lundiDe } from '../dates.js';
import { JOURS, MINIMUM, NOMS } from '../modele.js';
import { changerAutres, cocherAction, marquer, modifiable, reporterAction } from '../semaines.js';

import { frise, jeton } from '../zellige.js';

const ETATS = [['faite', 'Faite'], ['manquee', 'Manquée'], ['impossible', 'Impossible']];

export function lignePriere(ctx, priere, detail = null) {
  const lundi = lundiDe(priere.date);
  const ouverte = modifiable(ctx.etat, lundi);
  return h('div', { class: 'priere' },
    h('div', { class: 'entete' },
      h('p', {}, h('strong', {}, NOMS[priere.priere]), detail && ` · ${detail}`, priere.deplacee && ' · déplacée'),
      ouverte && priere.etat !== 'faite' && h('button', {
        type: 'button', class: 'discret',
        onclick: () => ctx.aller('semaine', { lundi, deplacement: priere.id })
      }, 'Déplacer')),
    h('div', { class: 'segments' },
      ETATS.map(([etat, nom]) => h('button', {
        type: 'button', disabled: !ouverte, 'aria-pressed': String(priere.etat === etat),
        // Un second appui annule la saisie.
        onclick: () => ctx.agir(() => marquer(ctx.etat, lundi, priere.id, priere.etat === etat ? 'prevue' : etat))
      }, nom))));
}

// Une étoile par jour : bleue si le Coran est lu, avec un cœur miel si une prière prévue est faite à la mosquée.
export function friseSemaine(ctx, lundi) {
  const { etat, aujourdhui } = ctx;
  const jours = [0, 1, 2, 3, 4, 5, 6].map(j => {
    const date = ajouterJours(lundi, j);
    const prieres = etat.semaines[lundi].prieres.filter(p => p.date === date);
    return {
      date,
      pleine: (etat.coran[date]?.minutes ?? 0) >= MINIMUM,
      coeur: prieres.some(p => p.etat === 'faite') ? 'fait' : prieres.some(p => p.etat === 'prevue') ? 'prevu' : null,
      courante: date === aujourdhui
    };
  });
  const description = jours.map(({ date, pleine, coeur }) => `${libelle(date)} : ${[
    pleine ? 'Coran lu' : 'Coran non noté',
    coeur && (coeur === 'fait' ? 'mosquée faite' : 'mosquée prévue')
  ].filter(Boolean).join(', ')}`).join(' ; ');
  return h('div', { class: 'semaine' },
    frise(lundi, jours, description),
    h('div', { class: 'initiales', 'aria-hidden': 'true' },
      jours.map(({ courante }, i) => h('span', { class: courante && 'courant' }, JOURS[i + 1][0]))),
    h('p', { class: 'legende' },
      h('span', {}, jeton('etoile pleine'), 'Coran lu'),
      h('span', {}, jeton('coeur fait'), 'Mosquée faite'),
      h('span', {}, jeton('coeur prevu'), 'Mosquée prévue')));
}

export function compteurAutres(ctx, lundi) {
  const { autres } = ctx.etat.semaines[lundi];
  const ouverte = modifiable(ctx.etat, lundi);
  const bouton = (ecart, signe, nom) => h('button', {
    type: 'button', 'aria-label': nom, disabled: !ouverte || autres + ecart < 0,
    onclick: () => ctx.agir(() => changerAutres(ctx.etat, lundi, ecart))
  }, signe);
  return h('div', { class: 'compteur' },
    h('p', {}, 'Autres prières à la mosquée', h('span', { class: 'aide' }, 'Cette semaine, hors Jumu’a')),
    h('div', { class: 'pas' }, bouton(-1, '−', 'Retirer une prière'), h('output', {}, String(autres)), bouton(1, '+', 'Ajouter une prière')));
}

export const listeActions = (ctx, lundi) => ctx.etat.semaines[lundi].actions.map((action, i) =>
  h('div', { class: 'action' },
    h('label', {},
      h('input', {
        type: 'checkbox', checked: action.faite, disabled: !modifiable(ctx.etat, lundi),
        onchange: () => ctx.agir(() => cocherAction(ctx.etat, lundi, i, !action.faite))
      }), ` ${action.texte}`),
    !action.faite && modifiable(ctx.etat, lundi) && h('button', {
      type: 'button', class: 'discret', onclick: () => ctx.agir(() => reporterAction(ctx.etat, lundi, i))
    }, 'Reporter à la semaine suivante')));
