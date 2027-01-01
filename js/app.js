import { carte, h, partager } from './dom.js';
import { dateLocale } from './dates.js';
import { etatInitial } from './modele.js';
import { assurerSemaines } from './semaines.js';
import { brut, charger, enregistrer } from './stockage.js';
import * as aujourdhui from './ecrans/aujourdhui.js';
import * as semaine from './ecrans/semaine.js';
import * as progression from './ecrans/progression.js';

const ECRANS = { aujourdhui, semaine, progression };
const contenu = document.querySelector('main');
const message = document.querySelector('#message');

const ctx = {
  etat: null,
  aujourdhui: dateLocale(),
  vue: { ecran: 'aujourdhui', lundi: null, decalage: 0, deplacement: null },

  signaler(texte) {
    message.textContent = texte;
    message.hidden = !texte;
  },

  agir(fn) {
    ctx.signaler('');
    try {
      fn();
    } catch (erreur) {
      ctx.signaler(erreur.message);
      return;
    }
    sauver();
    rendre();
  },

  aller(ecran, { lundi = null, deplacement = null } = {}) {
    Object.assign(ctx.vue, { ecran, lundi, deplacement, decalage: 0 });
    ctx.signaler('');
    rendre();
    window.scrollTo(0, 0);
  },

  remplacer(etat) {
    ctx.etat = etat;
    ctx.aller('aujourdhui');
    sauver();
  }
};

function sauver() {
  try {
    enregistrer(localStorage, ctx.etat);
  } catch {
    ctx.signaler('Enregistrement impossible. Exporte une sauvegarde depuis Progression avant de fermer.');
  }
}

function rendre() {
  document.querySelector('nav').hidden = !ctx.etat;
  if (!ctx.etat) {
    contenu.replaceChildren(h('h1', {}, 'Données illisibles'), carte('Que faire ?',
      h('p', {}, 'Rien n’a été effacé. Exporte les données brutes, puis importe ta dernière sauvegarde.'),
      h('button', {
        type: 'button', onclick: () => partager('donnees-brutes.txt', 'text/plain', brut(localStorage))
      }, 'Exporter les données brutes'),
      progression.champImport(ctx)));
    return;
  }
  assurerSemaines(ctx.etat, ctx.aujourdhui);
  contenu.replaceChildren(...ECRANS[ctx.vue.ecran].afficher(ctx));
  for (const bouton of document.querySelectorAll('nav button')) {
    if (bouton.dataset.ecran === ctx.vue.ecran) bouton.setAttribute('aria-current', 'page');
    else bouton.removeAttribute('aria-current');
  }
}

for (const bouton of document.querySelectorAll('nav button')) {
  bouton.addEventListener('click', () => ctx.aller(bouton.dataset.ecran));
}

// L'application reste souvent ouverte d'un jour à l'autre.
document.addEventListener('visibilitychange', () => {
  if (document.hidden || ctx.aujourdhui === dateLocale()) return;
  ctx.aujourdhui = dateLocale();
  ctx.aller('aujourdhui');
});

try {
  ctx.etat = charger(localStorage) ?? etatInitial(ctx.aujourdhui);
} catch (erreur) {
  console.error(erreur);
}
rendre();
if (ctx.etat) sauver();
navigator.storage?.persist?.();
navigator.serviceWorker?.register('./sw.js').catch(console.error);
