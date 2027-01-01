const utc = iso => new Date(`${iso}T00:00:00Z`);

export function ajouterJours(iso, n) {
  const date = utc(iso);
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}

export const jourSemaine = iso => ((utc(iso).getUTCDay() + 6) % 7) + 1;
export const lundiDe = iso => ajouterJours(iso, 1 - jourSemaine(iso));
export const ecartJours = (a, b) => Math.round((utc(b) - utc(a)) / 86400000);

export function dateLocale(date = new Date()) {
  const deux = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${deux(date.getMonth() + 1)}-${deux(date.getDate())}`;
}

const formater = (iso, options) => new Intl.DateTimeFormat('fr-FR', { ...options, timeZone: 'UTC' }).format(utc(iso));

export const libelle = iso => formater(iso, { weekday: 'long', day: 'numeric', month: 'long' });
export const jourMois = iso => formater(iso, { day: 'numeric', month: 'long' });
export const morceaux = iso => [{ weekday: 'long' }, { day: 'numeric' }, { month: 'long' }].map(o => formater(iso, o));
