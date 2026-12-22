// Chargement des fichiers de contenu (/data). Le code ne contient aucune règle ni aucun texte de jeu.
export const FICHIERS = ['reglages', 'textes', 'clients', 'techniciens', 'traits', 'regions', 'metiers', 'concurrents', 'chapitres', 'histoire', 'vie', 'monde', 'bureau', 'scenes', 'evenements', 'anecdotes', 'ville', 'taches', 'interieurs', 'objectifs', 'pieces', 'nouveautes', 'appelsOffres', 'defis', 'talents'];

export async function chargerDonnees(base = 'data/') {
  const D = {};
  await Promise.all(FICHIERS.map(async (f) => {
    const r = await fetch(base + f + '.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('Fichier de données manquant : ' + f);
    D[f] = await r.json();
  }));
  return D;
}
