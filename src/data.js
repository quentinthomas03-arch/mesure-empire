// Chargement des fichiers de contenu (/data). Le code ne contient aucune règle ni aucun texte de jeu.
export const FICHIERS = ['reglages', 'textes', 'clients', 'techniciens', 'traits', 'regions', 'metiers', 'concurrents', 'chapitres', 'histoire', 'vie', 'monde', 'bureau', 'scenes', 'evenements', 'anecdotes', 'ville', 'terrains', 'amenagements', 'ateliers', 'visites', 'taches', 'interieurs', 'objectifs', 'pieces', 'nouveautes', 'appelsOffres', 'defis', 'talents', 'guide', 'paris', 'drone', 'empire', 'envies', 'icones'];

export async function chargerDonnees(base = 'data/') {
  const D = {};
  await Promise.all(FICHIERS.map(async (f) => {
    const tot = (globalThis.__donnees || {})[f]; let r = tot && await tot.catch(() => null); // déjà demandé par index.html
    if (!r || !r.ok || r.bodyUsed) r = await fetch(base + f + '.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('Fichier de données manquant : ' + f);
    D[f] = await r.json();
  }));
  return D;
}
