// 1.10 : les deux grands projets (tour et transports), en tête de l'agence.
import * as THREE from 'three';
import { formatArgent } from '../logic/regles.js';

const points = (n, total) => '●'.repeat(n) + '○'.repeat(total - n);
export const EcransEmpire = {
  vueEmpire() {
    const j = this.jeu; if (!j.empireOuvert()) return '';
    const D = j.D.empire, carte = (id, titre, n, total, x, effet) => `<button class="carte-vie" data-empire="${id}"><b>${titre} <span class="cv-n">›</span></b><small>${points(n, total)} · ${effet} · ${x ? `suivant : ${x.nom}, ${formatArgent(x.prix)} €` : 'au sommet'}</small></button>`;
    return carte('tour', '🏢 ' + D.tour.nom, j.etagesTour(), D.tour.etages.length, j.prochainEtage(), `+${formatArgent(j.revenuTour())} €/h`) + carte('flotte', '🚁 Tes transports', j.palierFlotte(), D.transports.length, j.prochainTransport(), j.palierFlotte() ? `missions ${Math.round((1 - j.facteurFlotte()) * 100)} % plus courtes` : 'missions plus courtes');
  },
  ouvrirEmpire(quoi) {
    const j = this.jeu, D = j.D.empire, tour = quoi === 'tour';
    const corps = document.createElement('div'), pied = document.createElement('button'); pied.className = 'b-jaune';
    let vu = null;
    const maj = () => {
      const n = tour ? j.etagesTour() : j.palierFlotte(), x = tour ? j.prochainEtage() : j.prochainTransport(), liste = tour ? D.tour.etages : D.transports;
      const manque = x && j.e.stats.missions < x.missionsMin, ok = j.peutGrandir(x), cle = [n, ok, manque].join();
      if (cle === vu) return; vu = cle;
      corps.innerHTML = `<p class="texte petit">${tour ? `Chaque étage rapporte, jour et nuit. Aujourd’hui : <b>+${formatArgent(j.revenuTour())} €/h</b>.` : `Chaque palier raccourcit les missions. Aujourd’hui : <b>−${Math.round((1 - j.facteurFlotte()) * 100)} %</b>.`}</p>` +
        liste.map((e, i) => `<div class="rangee ${i > n ? 'verrou' : ''}"><div class="large"><b>${i < n ? '✓ ' : ''}${e.nom}</b><small>${tour ? `+${e.revenu} €/h` : `${e.texte} Missions −${Math.round(e.gain * 100)} %.`}${i < n ? '' : ` · ${formatArgent(e.prix)} €`}</small></div></div>`).slice(Math.max(0, n - 1), n + 3).join('');
      pied.hidden = !x; if (!x) return;
      pied.disabled = !ok; pied.textContent = manque ? `Encore ${x.missionsMin - j.e.stats.missions} missions` : `${tour ? 'Construire' : 'Acheter'} · ${formatArgent(x.prix)} €${ok ? '' : ' (pas assez)'}`;
    };
    const cadrer = () => {
      const b = this.ville.batiments.get('agence'); if (!b) return;
      const z = tour ? 0.95 : 0.6, v = new THREE.Vector3(b.def.x, tour ? 6 + j.etagesTour() : 6, b.def.z);
      requestAnimationFrame(() => this.ctrl.viser(this.cibleQuiMontre(v, innerWidth / 2, 90 + Math.max(60, (innerHeight - this.feuille.offsetHeight - 170) / 2), z), z));
    };
    pied.onclick = () => { if (tour ? j.batirEtage() : j.acheterTransport()) { vu = null; maj(); this.confettis(pied); cadrer(); } };
    maj();
    this.ouvrirFeuille({ icone: 'batiment', titre: tour ? D.tour.nom : 'Tes transports', corps, pied, maj });
    this.voile.classList.add('transparent'); cadrer();
  }
};
