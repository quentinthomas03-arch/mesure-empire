// Moteur 3D : rendu, caméra isométrique fixe, lumière, post-traitement, boucle.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'; // exemples three.js (MIT)
import { setEnvMap } from './assets.js';

export const QUALITES = {
  haute: { pixelRatio: 2.5, lisse: 4, ombre: 2048, ao: true, flou: true, halo: true, ombresChaqueImage: 2 },
  moyenne: { pixelRatio: 2, lisse: 4, ombre: 1536, ao: false, flou: true, halo: true, ombresChaqueImage: 3 },
  economie: { pixelRatio: 1.75, lisse: 2, ombre: 1024, ao: false, flou: false, ombresChaqueImage: 6 },
  legere: { pixelRatio: 1.35, lisse: 2, ombre: 1024, ao: false, flou: false, ombresChaqueImage: 12 } // seulement choisie par le réglage automatique
};

// Flou de profondeur façon maquette (tilt-shift) + léger vignettage.
// Étalonnage : couleurs un peu plus franches, ombres légèrement bleutées, lumières un peu chaudes.
const TiltShift = {
  uniforms: { tDiffuse: { value: null }, resolution: { value: new THREE.Vector2(1, 1) }, force: { value: 1.6 }, centre: { value: 0.5 }, bande: { value: 0.26 }, saturation: { value: 1.16 }, contraste: { value: 1.0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 resolution; uniform float force; uniform float centre; uniform float bande; uniform float saturation; uniform float contraste; varying vec2 vUv;
    void main(){
      float d = max(0.0, abs(vUv.y - centre) - bande) / (0.5 - bande);
      d = smoothstep(0.0, 1.0, d);
      float r = d * force;
      vec4 c = texture2D(tDiffuse, vUv);
      if (r > 0.01) {
        vec4 s = vec4(0.0); float t = 0.0;
        // Seize points en spirale : le même flou qu'une grille de 49, trois fois moins cher.
        for (int i = 0; i < 16; i++) {
          float a = float(i) * 2.39996, q = sqrt((float(i) + 0.5) / 16.0) * 3.5;
          vec2 o = vec2(cos(a), sin(a)) * q * r / resolution * 1.4;
          float w = 1.0 - q / 5.0;
          s += texture2D(tDiffuse, vUv + o) * w; t += w;
        }
        c = s / t;
      }
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      c.rgb = max(mix(vec3(l), c.rgb, saturation), 0.0);
      // 1.3 : courbe en S douce, plus « photo de maquette » que « bonbon ».
      c.rgb = clamp((c.rgb - 0.5) * contraste + 0.5, 0.0, 1.0);
      c.rgb = mix(c.rgb, c.rgb * c.rgb * (3.0 - 2.0 * c.rgb), 0.12);
      float ombre = 1.0 - smoothstep(0.0, 0.35, l);
      c.rgb *= mix(vec3(1.0), vec3(0.96, 0.98, 1.14), ombre * 0.7);
      c.rgb *= mix(vec3(1.0), vec3(1.03, 1.0, 0.96), smoothstep(0.5, 1.2, l));
      vec2 v = vUv - 0.5; float vig = smoothstep(0.85, 0.3, length(v * vec2(0.9, 0.75)));
      c.rgb *= mix(0.92, 1.0, vig);
      gl_FragColor = c;
    }`
};

export class Moteur {
  constructor(conteneur, qualite = 'moyenne') {
    this.conteneur = conteneur;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap; // (« Soft » est converti en PCF au premier rendu : tout serait préparé deux fois)
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    conteneur.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#bfe0f2');
    // Brume légère au loin : la campagne se fond dans le ciel quand on dézoome.
    this.scene.fog = new THREE.Fog('#bfe0f2', 262, 520);


    // Caméra orthographique isométrique, regard depuis le sud-est.
    this.camera = new THREE.OrthographicCamera(-10, 10, 10, -10, -400, 600);
    this.dir = new THREE.Vector3(1, 1.05, 1.15).normalize();
    this.cible = new THREE.Vector3();
    this.vueHauteur = 60; // mètres visibles verticalement à zoom 1
    this.zoom = 1;

    // Lumières : ciel + soleil.
    this.hemi = new THREE.HemisphereLight('#cfe4ff', '#b9a37c', 1.25);
    this.scene.add(this.hemi);
    this.soleil = new THREE.DirectionalLight('#ffeccb', 2.6);
    this.soleil.castShadow = true;
    this.soleil.shadow.bias = -0.0004;
    this.soleil.shadow.normalBias = 0.04;
    this.soleil.shadow.radius = 3;
    this.scene.add(this.soleil);
    this.scene.add(this.soleil.target);
    this.directionSoleil = new THREE.Vector3(-0.55, 1, 0.35).normalize();

    this.miseAJour = [];
    // Point de vue : quart de tour (0 à 3) et inclinaison ; la lumière tourne avec, les façades vues restent éclairées.
    this.angle = { v: 0, but: 0 }; this.incl = { v: 1.05, but: 1.05 };
    this.horloge = new THREE.Clock();
    this.compteurImages = 0;
    this.appliquerQualite(qualite);
    this.redimensionner();
    window.addEventListener('resize', () => this.redimensionner());
    // Reflets : dessinés en dernier, sinon la mise à la taille de l'écran attend qu'ils soient finis.
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.env = pm.fromScene(new RoomEnvironment(), 0.04, 0.1, 100, { size: 128 }).texture;
    setEnvMap(this.env);
  }

  appliquerQualite(nom) {
    this.qualiteNom = QUALITES[nom] ? nom : 'moyenne';
    const q = this.q = QUALITES[this.qualiteNom];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatio));
    const s = this.soleil.shadow;
    if (s.map) { s.map.dispose(); s.map = null; }
    s.mapSize.set(q.ombre, q.ombre);
    this.construireComposeur();
    this.redimensionner();
  }

  // Prépare tous les effets sans figer la page, y compris ceux du post-traitement.
  async preparer() {
    const r = this.renderer, C = this.composer, S = new THREE.Scene(), F = new THREE.Scene(), g = new THREE.PlaneGeometry(1, 1), mat = (x, o) => { if (x && x.isMaterial) o.add(new THREE.Mesh(g, x)); };
    // Au lancement, seulement ce qui se voit vraiment : la carte graphique prépare deux fois moins d'effets. Le reste suit, sans bloquer (preparerReste).
    const vus = { traverse: (f) => this.scene.traverseVisible((o) => { if (o.layers.test(this.camera.layers)) f(o); }), traverseVisible() {} };
    for (const p of C.passes) { if (p.enabled) for (const [k, x] of Object.entries(p)) if (k !== 'scene') for (const y of Array.isArray(x) ? x : [x]) mat(y, p === C.passes[C.passes.length - 1] ? F : S); }
    r.setRenderTarget(C.renderTarget1); const L = [r.compileAsync(vus, this.camera, this.scene), r.compileAsync(S, this.camera)];
    r.setRenderTarget(null); L.push(r.compileAsync(F, this.camera)); await Promise.all(L); g.dispose();
  }

  preparerReste() { const r = this.renderer, a = r.getRenderTarget(); r.setRenderTarget(this.composer.renderTarget1); const p = r.compileAsync(this.scene, this.camera); r.setRenderTarget(a); return p.catch(() => {}); }

  construireComposeur() {
    const r = this.renderer;
    this.composer = new EffectComposer(r);
    // Bords lissés : sans cela, la ville est dessinée en escaliers (l'antialias du moteur ne vaut que pour l'écran, pas pour les effets).
    this.composer.renderTarget2.samples = this.q.lisse || 0; if (this.q.ao) this.composer.renderTarget1.samples = this.q.lisse || 0;
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.passeAO = null;
    if (this.q.ao) {
      const ao = new GTAOPass(this.scene, this.camera, 1, 1);
      ao.output = GTAOPass.OUTPUT.Default;
      ao.blendIntensity = 0.75;
      ao.updateGtaoMaterial({ radius: 2.2, distanceExponent: 1.4, thickness: 2, scale: 1, samples: 12 });
      this.composer.addPass(ao);
      this.passeAO = ao;
    }
    // Halo des lumières la nuit (fenêtres, lampadaires) : éteint le jour pour ne rien coûter.
    this.passeHalo = null;
    if (this.q.halo) {
      const w = this.conteneur.clientWidth || window.innerWidth, h = this.conteneur.clientHeight || window.innerHeight;
      this.passeHalo = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0, 0.5, 0.82);
      this.passeHalo.enabled = false; this.composer.addPass(this.passeHalo);
      if (this._nuit) this.nuit(this._nuit, true);
    }
    // Toujours présente (étalonnage) ; le flou maquette seulement si la qualité le permet.
    this.passeFlou = new ShaderPass(TiltShift);
    if (!this.q.flou) this.passeFlou.uniforms.force.value = 0;
    this.composer.addPass(this.passeFlou);
    this.composer.addPass(new OutputPass());
  }

  // k de 0 (jour) à 1 (pleine nuit).
  nuit(k, force) {
    if (!force && this._nuit !== undefined && Math.abs(this._nuit - k) < 0.01) return;
    this._nuit = k; const p = this.passeHalo; if (!p) return;
    p.enabled = k > 0.05; p.strength = 0.75 * k;
  }

  redimensionner() {
    const w = this.conteneur.clientWidth || window.innerWidth;
    const h = this.conteneur.clientHeight || window.innerHeight;
    this.largeur = w; this.hauteur = h;
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);
    if (this.passeFlou) this.passeFlou.uniforms.resolution.value.set(w * this.renderer.getPixelRatio(), h * this.renderer.getPixelRatio());
    this.majCamera();
  }

  orienter() {
    const a = Math.atan2(1, 1.15) + this.angle.v, h = 1.524, b = this.angle.v, c = Math.cos(b), s = Math.sin(b);
    this.dir.set(Math.sin(a) * h, this.incl.v, Math.cos(a) * h).normalize();
    this.directionSoleil.set(-0.55 * c + 0.35 * s, 1, 0.55 * s + 0.35 * c).normalize();
    this.majCamera();
  }
  tourner(n = 1) { this.angle.but += n * Math.PI / 2; }
  vueRue(oui) { this.incl.but = oui ? 0.5 : 1.05; }
  vueNormale(sec) { this.angle.v = Math.atan2(Math.sin(this.angle.v), Math.cos(this.angle.v)); this.angle.but = 0; this.incl.but = 1.05; if (sec) { this.angle.v = 0; this.incl.v = 1.05; this.orienter(); } }
  animerVue(dt) {
    let bouge = false; for (const x of [this.angle, this.incl]) { const d = x.but - x.v; if (Math.abs(d) < 0.0005) { if (d) { x.v = x.but; bouge = true; } continue; } x.v += d * Math.min(1, dt * 6); bouge = true; }
    if (bouge) this.orienter();
  }

  majCamera() {
    const h = this.vueHauteur / this.zoom;
    const a = this.largeur / this.hauteur;
    const c = this.camera;
    c.left = -h * a / 2; c.right = h * a / 2; c.top = h / 2; c.bottom = -h / 2;
    c.position.copy(this.cible).addScaledVector(this.dir, 200);
    c.lookAt(this.cible);
    c.updateProjectionMatrix();
    // L'ombre suit la zone visible.
    const s = this.soleil;
    s.position.copy(this.cible).addScaledVector(this.directionSoleil, 120);
    s.target.position.copy(this.cible);
    const e = Math.max(48, h * Math.max(1, a) * 0.95);
    const sc = s.shadow.camera;
    sc.left = -e; sc.right = e; sc.top = e; sc.bottom = -e; sc.near = 10; sc.far = 300;
    sc.updateProjectionMatrix();
  }

  // Convertit un point du monde en pixels d'écran (CSS).
  versEcran(v, out = { x: 0, y: 0, visible: true }) {
    const p = v.clone().project(this.camera);
    out.x = (p.x + 1) / 2 * this.largeur;
    out.y = (1 - p.y) / 2 * this.hauteur;
    out.visible = p.x > -1.2 && p.x < 1.2 && p.y > -1.2 && p.y < 1.2;
    return out;
  }

  demarrer() {
    const boucle = () => {
      this.raf = requestAnimationFrame(boucle);
      if (document.hidden) return;
      const d = this.horloge.getDelta();
      if (d > 0.3) { this._acc = this._n = this._lent = this._s = 0; } // fenêtre cachée ou bridée par le navigateur : ce n'est pas l'appareil qui peine
      this.image(Math.min(d, 0.1));
    };
    boucle();
  }

  // La vue actuelle, copiée dans une image (Gazette, carte postale).
  photo() { this.composer.render(0); const s = this.renderer.domElement, c = document.createElement('canvas'); c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); return c; }

  // Une image : mise à jour puis rendu (appelable à la main pour les vérifications).
  image(dt) {
    this.tempsEcoule = (this.tempsEcoule || 0) + dt;
    for (const f of this.miseAJour) f(dt, this.tempsEcoule);
    if (this.scene.background && this.scene.background.isColor) this.scene.fog.color.copy(this.scene.background);
    this.compteurImages++;
    // Sans carte d'ombres, la carte graphique refuse de dessiner la ville : elle est toujours calculée d'abord.
    this.renderer.shadowMap.autoUpdate = !this.soleil.shadow.map || (this.compteurImages % this.q.ombresChaqueImage) === 0;
    // Un écran de menu cache presque toute la ville : une image sur trois suffit, le menu défile mieux.
    const couvert = this.couvert && this.couvert();
    if (this.fusion) this.fusion.suivre();
    if (!couvert || this.compteurImages % 3 === 0) this.composer.render(dt);
    if (!couvert) this.mesurerFps(dt);
  }

  // Qualité automatique : si l'appareil peine trois secondes de suite, on allège d'un cran ; s'il est très à l'aise, le cran
  // au-dessus est proposé au prochain lancement. (30 images/s = mode économie d'énergie d'iOS : on n'y touche pas.)
  ajuster() {
    if (!this.auto) return; const L = ['haute', 'moyenne', 'economie', 'legere'], i = L.indexOf(this.qualiteNom); this._s = (this._s || 0) + 1; if (this._s < 4 || (this.tempsEcoule || 0) < 15) return; // les à-coups du démarrage ne comptent pas
   
    const ordi = this.auto.max === 0, ratio = this.renderer.getPixelRatio(); this._lent = this.fps < (ordi ? 48 : 26) ? (this._lent || 0) + 1 : 0; this._vif = this.fps >= 57 ? (this._vif || 0) + 1 : 0;
    // Ordinateur : on affine d'abord la finesse de l'image, invisible à l'œil, avant de toucher aux effets.
    if (this._lent >= 3 && ordi && ratio > 1) { this._lent = this._s = 0; this.finesse(Math.max(1, ratio - 0.25)); }
    else if (this._lent >= 3 && i < 3 && (!ordi || this.fps < 26)) { this._lent = 0; this._s = 0; this.appliquerQualite(L[i + 1]); this.auto(L[i + 1]); }
    else if (this._vif === 40 && i > (this.auto.max || 0)) this.auto(L[i - 1]);
  }

  finesse(x) { this.renderer.setPixelRatio(x); this.composer.setPixelRatio(x); this.redimensionner(); }

  mesurerFps(dt) {
    this._acc = (this._acc || 0) + dt; this._n = (this._n || 0) + 1;
    if (this._acc > 1) { this.fps = Math.round(this._n / this._acc); this._acc = 0; this._n = 0; this.ajuster(); }
  }
}
