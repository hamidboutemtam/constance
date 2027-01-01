import { h } from '../dom.js';
import { lundiDe } from '../dates.js';
import { NOMS } from '../modele.js';
import { changerAutres, cocherAction, marquer, modifiable, reporterAction } from '../semaines.js';

const ETATS = [['faite', 'Faite'], ['manquee', 'Manquée'], ['impossible', 'Impossible']];

export function lignePriere(ctx, priere, detail = null) {
  const lundi = lundiDe(priere.date);
  const ouverte = modifiable(ctx.etat, lundi);
  return h('div', { class: 'priere' },
    h('p', {}, h('strong', {}, NOMS[priere.priere]), detail && ` · ${detail}`, priere.deplacee && ' · déplacée'),
    h('div', { class: 'boutons' },
      ETATS.map(([etat, nom]) => h('button', {
        type: 'button', disabled: !ouverte, 'aria-pressed': String(priere.etat === etat),
        // Un second appui annule la saisie.
        onclick: () => ctx.agir(() => marquer(ctx.etat, lundi, priere.id, priere.etat === etat ? 'prevue' : etat))
      }, nom)),
      ouverte && priere.etat !== 'faite' && h('button', {
        type: 'button', class: 'discret',
        onclick: () => ctx.aller('semaine', { lundi, deplacement: priere.id })
      }, 'Déplacer')));
}

export function compteurAutres(ctx, lundi) {
  const { autres } = ctx.etat.semaines[lundi];
  const ouverte = modifiable(ctx.etat, lundi);
  const bouton = (ecart, signe, nom) => h('button', {
    type: 'button', 'aria-label': nom, disabled: !ouverte || autres + ecart < 0,
    onclick: () => ctx.agir(() => changerAutres(ctx.etat, lundi, ecart))
  }, signe);
  return h('div', { class: 'compteur' },
    h('p', {}, `Autres prières à la mosquée cette semaine, hors Jumu’a : ${autres}`),
    h('div', { class: 'boutons' }, bouton(-1, '−', 'Retirer une prière'), bouton(1, '+', 'Ajouter une prière')));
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
