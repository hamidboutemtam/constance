// Les enfants texte passent par append : ils ne sont jamais interprétés comme du HTML.
export function h(balise, attributs = {}, ...enfants) {
  const element = document.createElement(balise);
  for (const [cle, valeur] of Object.entries(attributs)) {
    if (valeur === null || valeur === undefined || valeur === false) continue;
    if (cle.startsWith('on')) element.addEventListener(cle.slice(2), valeur);
    else element.setAttribute(cle, valeur === true ? '' : String(valeur));
  }
  element.append(...enfants.flat(Infinity).filter(e => e !== null && e !== undefined && e !== false));
  return element;
}

export const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

export const choix = (options, actuel, attributs = {}) => h('select', attributs,
  options.map(([valeur, texte]) => h('option', { value: valeur, selected: valeur === actuel }, texte)));

export const carte = (titre, ...enfants) => h('section', { class: 'carte' }, h('h2', {}, titre), ...enfants);

export async function partager(nom, type, contenu) {
  const fichier = new File([contenu], nom, { type });
  if (navigator.canShare?.({ files: [fichier] })) {
    try {
      await navigator.share({ files: [fichier] });
    } catch (erreur) {
      if (erreur.name !== 'AbortError') throw erreur;
    }
    return;
  }
  const url = URL.createObjectURL(fichier);
  h('a', { href: url, download: nom }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
