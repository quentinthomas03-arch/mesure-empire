// 1.3 : pictogrammes plats au trait (dessinés pour Mesure Empire, grille 24 × 24).
// Remplacent les icônes 3D dans les listes, la barre d'onglets et le haut de l'écran.
// Les portraits (p-*) et Gérard gardent leur rendu 3D : ce sont des personnes.
const T = (d) => d; // lisibilité
export const PICTOS = {
  piece: T('<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.2a3.6 3.6 0 1 0 0 5.6M7.8 11h5M7.8 13.2h5"/>'),
  chrono: T('<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.6 1.8M10 2.8h4M12 2.8v2.7"/>'),
  voiture: T('<path d="M3.5 15.5v-3l2-4.5h9l3.5 4.5h2.5v3"/><path d="M3.5 15.5h1.6M9.9 15.5h4.2M18.9 15.5h1.6"/><circle cx="7.5" cy="16" r="2.2"/><circle cx="16.5" cy="16" r="2.2"/><path d="M8 8v4.5M5.6 12.5h12.4"/>'),
  etoile: T('<path d="M12 3.2l2.6 5.5 6 .7-4.4 4.1 1.2 5.9L12 16.5l-5.4 2.9 1.2-5.9-4.4-4.1 6-.7z"/>'),
  missions: T('<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 4.5V3.5h6v1M8.5 10h7M8.5 13.5h7M8.5 17h4"/>'),
  cadenas: T('<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2.5"/>'),
  livre: T('<path d="M4 5.5c2.7-1.2 5.3-1.2 8 0v14c-2.7-1.2-5.3-1.2-8 0zM20 5.5c-2.7-1.2-5.3-1.2-8 0v14c2.7-1.2 5.3-1.2 8 0z"/>'),
  labo: T('<path d="M9.5 3.5h5M10.3 3.5v6L5 18.6A1.6 1.6 0 0 0 6.4 21h11.2a1.6 1.6 0 0 0 1.4-2.4L13.7 9.5v-6"/><path d="M7.6 14.5h8.8"/>'),
  diplome: T('<rect x="3.5" y="4.5" width="17" height="12" rx="1.5"/><path d="M7 8.5h10M7 11.5h5"/><circle cx="16" cy="14.5" r="2.5"/><path d="M14.8 16.7l-.8 3.8 2-1 2 1-.8-3.8"/>'),
  batiment: T('<path d="M4 21V8.5l8-4.5 8 4.5V21M2.5 21h19"/><path d="M8 11h2M14 11h2M8 15h2M14 15h2M10.5 21v-3h3v3"/>'),
  trophee: T('<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 5.5H5v1.5a3 3 0 0 0 3 3M16 5.5h3v1.5a3 3 0 0 1-3 3M12 13v4M8.5 20.5h7M9.5 20.5l.5-3.5h4l.5 3.5"/>'),
  telephone: T('<rect x="7" y="2.8" width="10" height="18.4" rx="2.2"/><path d="M10.5 18h3"/>'),
  carte: T('<path d="M3.5 6.5l5.5-2.5 6 2.5 5.5-2.5v13.5L15 20l-6-2.5-5.5 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>'),
  reglages: T('<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>'),
  rapport: T('<path d="M6 3h8.5L19 7.5V21H6z"/><path d="M14 3v5h5M9 12h7M9 15h7M9 18h4"/>'),
  coffre: T('<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="12" cy="12" r="3.2"/><path d="M12 8.8v1M12 14.2v1M15.2 12h-1M9.8 12h-1M6 19v1.5M18 19v1.5"/>'),
  cible: T('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>'),
  cadeau: T('<rect x="4" y="9" width="16" height="4" rx="1"/><path d="M5.5 13v7.5h13V13M12 9v11.5M12 9c-1.5-3.5-5.5-4-5.5-1.5S10 9 12 9zM12 9c1.5-3.5 5.5-4 5.5-1.5S14 9 12 9z"/>'),
  evenement: T('<rect x="4" y="5" width="16" height="15.5" rx="2"/><path d="M4 9.5h16M8.5 3v4M15.5 3v4M8 13.5h2M14 13.5h2M8 17h2"/>'),
  stats: T('<path d="M4 20.5h16M6.5 20.5v-6M11 20.5v-10M15.5 20.5v-7M20 20.5V5.5"/>'),
  client: T('<path d="M3 21V11l5 3v-3l5 3V6.5h3.5V4h2.5v17M2 21h20"/><path d="M7 17.5h2M12 17.5h2"/>'),
  // Météo : dessinée ici, parce que l'emoji du brouillard est un carré gris sur iPhone.
  m_soleil: T('<circle cx="12" cy="12" r="4.2"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M5.6 18.4l1.6-1.6M16.8 7.2l1.6-1.6"/>'),
  m_nuages: T('<path d="M7 18.5a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6 1.2 3.4 3.4 0 0 1-.2 6.8z"/>'),
  m_pluie: T('<path d="M7 14.5a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6 1.2 3.4 3.4 0 0 1-.2 6.8z"/><path d="M8.5 17.5l-1 3M12.5 17.5l-1 3M16.5 17.5l-1 3"/>'),
  m_vent: T('<path d="M3 9h11a2.8 2.8 0 1 0-2.8-2.8M3 13h15a2.8 2.8 0 1 1-2.8 2.8M3 17h7"/>'),
  m_orage: T('<path d="M7 14a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6 1.2A3.4 3.4 0 0 1 17 14"/><path d="M12.8 11l-3 5h4l-2.6 5"/>'),
  m_brouillard: T('<path d="M4 7h11M18 7h2M4 11h2M9 11h11M4 15h12M19 15h1M7 19h10"/>'),
  m_canicule: T('<path d="M10 13.6V5.5a2 2 0 0 1 4 0v8.1a4 4 0 1 1-4 0z"/><path d="M12 9.5v7M17.5 5h3M17.5 8.5h2"/>'),
  m_neige: T('<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.8 4.6L12 6.8l2.2-2.2M9.8 19.4l2.2-2.2 2.2 2.2"/>'),
  perso: T('<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5c.8-4 3.8-6 7.5-6s6.7 2 7.5 6"/>')
};
// Teinte de la tuile derrière le picto (dans les listes).
export const TEINTES = {
  piece: 'or', coffre: 'or', trophee: 'or', etoile: 'or', cadeau: 'rose',
  chrono: 'gris', reglages: 'gris', cadenas: 'gris',
  voiture: 'bleu', missions: 'bleu', telephone: 'bleu', batiment: 'bleu', carte: 'bleu', perso: 'bleu',
  labo: 'vert', rapport: 'vert', diplome: 'vert', livre: 'vert', cible: 'rouge', evenement: 'violet', stats: 'violet', client: 'ardoise'
};
export function picto(nom, cls = '') {
  const d = PICTOS[nom]; if (!d) return null;
  return `<span class="ico picto pk-${TEINTES[nom] || 'bleu'} ${cls}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg></span>`;
}
