// Fumée des cheminées : particules douces qui montent, grossissent et s'effacent.
import * as THREE from 'three';

export class Fumee {
  constructor(moteur, sources, parSource = 26) {
    this.m = moteur; this.sources = sources; this.n = sources.length * parSource; this.parSource = parSource;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(this.n * 3); this.taille = new Float32Array(this.n); this.alpha = new Float32Array(this.n); this.coul = new Float32Array(this.n * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('taille', new THREE.BufferAttribute(this.taille, 1));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1));
    g.setAttribute('couleur', new THREE.BufferAttribute(this.coul, 3));
    this.age = new Float32Array(this.n); this.vie = new Float32Array(this.n); this.vit = new Float32Array(this.n * 3);
    for (let i = 0; i < this.n; i++) { this.vie[i] = 5 + Math.random() * 3; this.age[i] = Math.random() * this.vie[i]; this.renaitre(i, true); }
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { echelle: { value: 1 }, lumiere: { value: new THREE.Color('#ffffff') } },
      vertexShader: `attribute float taille; attribute float alpha; attribute vec3 couleur; uniform float echelle; varying float vA; varying vec3 vC;
        void main(){ vA = alpha; vC = couleur; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = taille * echelle; }`,
      fragmentShader: `varying float vA; varying vec3 vC; uniform vec3 lumiere;
        void main(){ vec2 p = gl_PointCoord - 0.5; float d = length(p); if (d > 0.5) discard;
          float a = smoothstep(0.5, 0.15, d) * vA; float ombre = 0.82 + 0.18 * smoothstep(0.3, -0.3, p.y + p.x * 0.4);
          gl_FragColor = vec4(vC * lumiere * ombre, a);
          #include <colorspace_fragment>
        }`
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    moteur.scene.add(this.points);
    this.intensite = 1;
  }

  renaitre(i, debut) {
    const s = this.sources[Math.floor(i / this.parSource)];
    const c = new THREE.Color(s.teinte);
    this.pos[i * 3] = s.position.x + (Math.random() - 0.5) * 0.6; this.pos[i * 3 + 1] = s.position.y; this.pos[i * 3 + 2] = s.position.z + (Math.random() - 0.5) * 0.6;
    this.vit[i * 3] = 0.35 + Math.random() * 0.3; this.vit[i * 3 + 1] = 1.6 + Math.random() * 0.8; this.vit[i * 3 + 2] = 0.15 + Math.random() * 0.25;
    this.coul[i * 3] = c.r; this.coul[i * 3 + 1] = c.g; this.coul[i * 3 + 2] = c.b;
    if (!debut) this.age[i] = 0;
    else { const a = this.age[i]; for (let k = 0; k < 3; k++) this.pos[i * 3 + k] += this.vit[i * 3 + k] * a; }
  }

  animer(dt) {
    const m = this.m;
    // taille en pixels selon le zoom (caméra orthographique)
    this.mat.uniforms.echelle.value = m.hauteur / (m.camera.top - m.camera.bottom) * m.renderer.getPixelRatio();
    for (let i = 0; i < this.n; i++) {
      this.age[i] += dt;
      if (this.age[i] > this.vie[i]) this.renaitre(i, false);
      const k = this.age[i] / this.vie[i];
      for (let j = 0; j < 3; j++) this.pos[i * 3 + j] += this.vit[i * 3 + j] * dt * (j === 1 ? (1 - k * 0.6) : 1);
      this.taille[i] = 1.7 + Math.sqrt(k) * 3.6;
      this.alpha[i] = Math.min(1, k * 25) * (1 - k) * (1 - k) * 0.95 * this.intensite * (this.sources[Math.floor(i / this.parSource)].cache ? 0 : 1);
    }
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = true; g.attributes.taille.needsUpdate = true; g.attributes.alpha.needsUpdate = true; g.attributes.couleur.needsUpdate = true;
  }
}
