// 1.7 : la fiche d'un aménagement de la ville (panneau « + » ou bâtiment déjà posé).
import * as THREE from 'three';
import { formatArgent } from '../logic/regles.js';

export const EcransAmenagements = {
  ouvrirAmenagement(id) {
    const j = this.jeu, a = j.amenagement(id); if (!a) return;
    const corps = document.createElement('div'), pied = document.createElement('button'); pied.className = 'b-jaune';
    let vu = null;
    const maj = () => {
      const n = j.niveauAm(id), prix = j.prixAm(id), cle = n + '|' + (prix != null && j.e.argent >= prix); if (cle === vu) return; vu = cle;
      corps.innerHTML = `<p class="texte">${n ? '★'.repeat(n) + '☆'.repeat(3 - n) + ' · ' + a.textes[n - 1] : 'Terrain libre.'}</p>${n ? `<p class="texte petit">Rapporte <b>+${j.revenuAm(n)} €/h</b></p>` : ''}${prix != null ? `<p class="texte"><b>${n ? 'Niveau ' + (n + 1) : 'Construire'} :</b> ${a.textes[n]} <b>+${j.revenuAm(n + 1)} €/h</b></p>` : '<p class="texte petit">Au maximum.</p>'}`;
      pied.hidden = prix == null; if (prix == null) return;
      const ok = j.e.argent >= prix; pied.disabled = !ok; pied.textContent = `${n ? 'Agrandir' : 'Construire'} · ${formatArgent(prix)}${ok ? '' : ' (pas assez)'}`;
    };
    pied.onclick = () => { if (j.amenager(id)) { vu = null; maj(); this.confettis(pied); } };
    maj();
    this.ouvrirFeuille({ icone: 'batiment', titre: a.nom, sousTitre: 'Aménagement de la ville', corps, pied, maj });
    this.voile.classList.add('transparent');
    const z = Math.min(this.ctrl.zoomMax, 1.5);
    requestAnimationFrame(() => this.ctrl.viser(this.cibleQuiMontre(new THREE.Vector3(a.x, 2, a.z), innerWidth / 2, 90 + Math.max(60, (innerHeight - this.feuille.offsetHeight - 170) / 2), z), z));
  }
};
