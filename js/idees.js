import { ecartJours } from './dates.js';

// Une ligne par catégorie : famille, aumône, entraide, comportement.
export const IDEES = [
  ['Appeler un proche', 'Rendre visite à un parent', 'Aider à une tâche sans qu’on me le demande'],
  ['Faire un petit don', 'Offrir un repas', 'Donner un vêtement en bon état'],
  ['Aider un voisin', 'Rendre service à un collègue', 'Participer au rangement de la mosquée'],
  ['M’excuser auprès de quelqu’un', 'Passer une journée sans médisance', 'Remercier sincèrement une personne']
];

const modulo = (n, m) => ((n % m) + m) % m;

export function proposerIdees(lundi, decalage) {
  const tour = ecartJours('2027-01-04', lundi) / 7 + decalage;
  return IDEES.filter((_, categorie) => categorie !== modulo(tour, 4))
    .map(categorie => categorie[modulo(tour, 3)]);
}
