import { h } from './dom.js';

const CARREAU = 40;

function s(balise, attributs = {}, ...enfants) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', balise);
  for (const [cle, valeur] of Object.entries(attributs)) element.setAttribute(cle, String(valeur));
  element.append(...enfants.flat(Infinity).filter(Boolean));
  return element;
}

// Le khatam : deux carrés croisés, soit 16 sommets. Ses pointes touchent le bord du carreau.
function khatam(cx, cy, rayon) {
  return Array.from({ length: 16 }, (_, i) => {
    const r = i % 2 ? rayon * 0.7654 : rayon;
    const angle = (i * Math.PI) / 8;
    return `${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`;
  }).join(' ');
}

const dejaPosees = new Map();

// Chaque case est { pleine, coeur: 'fait' | 'prevu' | null, courante }.
// Une étoile qui vient d'être gagnée se pose une seule fois, pas à chaque affichage.
export function frise(nom, cases, libelle, colonnes = cases.length) {
  const lignes = Math.ceil(cases.length / colonnes);
  return s('svg', {
    class: 'zellige', viewBox: `0 0 ${colonnes * CARREAU} ${lignes * CARREAU}`, role: 'img', 'aria-label': libelle
  }, s('rect', { class: 'fond', width: colonnes * CARREAU, height: lignes * CARREAU }), cases.map(({ pleine, coeur, courante }, i) => {
    const [cx, cy] = [(i % colonnes + 0.5) * CARREAU, (Math.floor(i / colonnes) + 0.5) * CARREAU];
    const cle = `${nom}/${i}`;
    const pose = pleine && dejaPosees.get(cle) === false;
    dejaPosees.set(cle, Boolean(pleine));
    return s('g', {},
      s('polygon', {
        class: `etoile ton${(i * 5) % 3}${pleine ? ' pleine' : ''}${pose ? ' pose' : ''}`, points: khatam(cx, cy, CARREAU / 2)
      }),
      courante && s('polygon', { class: 'courante', points: khatam(cx, cy, 15) }),
      coeur && s('polygon', { class: `coeur ${coeur}`, points: khatam(cx, cy, 8) }));
  }));
}

export const jeton = genre => s('svg', { class: 'jeton', viewBox: '0 0 20 20', 'aria-hidden': 'true' },
  s('polygon', { class: genre, points: khatam(10, 10, 10) }));

// Arc outrepassé : il descend de 30° sous son centre, avec des claveaux alternés brique et stuc.
export function portail(jour, numero, mois) {
  const [cx, cy, interieur, exterieur] = [200, 138, 88, 126];
  const point = (rayon, degres) => {
    const a = (degres * Math.PI) / 180;
    return `${(cx + rayon * Math.cos(a)).toFixed(2)} ${(cy + rayon * Math.sin(a)).toFixed(2)}`;
  };
  const claveaux = Array.from({ length: 15 }, (_, i) => {
    const [a, b] = [150 + i * 16, 166 + i * 16];
    return s('path', {
      class: i % 2 ? 'brique' : 'claveau',
      d: `M${point(exterieur, a)}A${exterieur} ${exterieur} 0 0 1 ${point(exterieur, b)}L${point(interieur, b)}A${interieur} ${interieur} 0 0 0 ${point(interieur, a)}Z`
    });
  });
  // Le sommier prolonge le dernier claveau jusqu'au chapiteau.
  const sommier = sens => s('path', {
    class: 'claveau', d: `M${cx + sens * 76.21} 182V202H${cx + sens * 112}V200.5L${cx + sens * 109.12} 201Z`
  });
  const colonne = x => [
    s('path', { class: 'chapiteau', d: `M${x + 2} 202H${x + 34}L${x + 27} 224H${x + 9}Z` }),
    s('rect', { class: 'brique', x: x + 8, y: 224, width: 20, height: 4 }),
    s('rect', { class: 'fut', x: x + 10, y: 228, width: 16, height: 62 })
  ];
  return h('div', { class: 'portail' },
    s('svg', { viewBox: '0 0 400 290', 'aria-hidden': 'true' },
      s('defs', {}, s('pattern', { id: 'stuc', width: 32, height: 32, patternUnits: 'userSpaceOnUse' },
        s('polygon', { class: 'relief', points: khatam(16, 16, 16) }),
        s('polygon', { class: 'relief', points: khatam(16, 16, 6) }))),
      s('rect', { x: 1, y: 2, width: 398, height: 288, fill: 'url(#stuc)' }),
      s('path', { class: 'alfiz', d: 'M1 290V2H399V290M9 290V10H391V290' }),
      s('path', {
        class: 'passage',
        d: `M${point(interieur, 150)}A${interieur} ${interieur} 0 1 1 ${point(interieur, 30)}V202H286V290H114V202H${cx - 76.21}Z`
      }),
      colonne(88), colonne(276), sommier(-1), sommier(1), claveaux),
    h('h1', {}, h('span', {}, jour), ' ', h('span', { class: 'numero' }, numero), ' ', h('span', {}, mois)));
}
