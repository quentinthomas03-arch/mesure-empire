// Rivière animée : courant, reflets, écume le long des berges, lit sableux.
import * as THREE from 'three';

export function creerEau(ville, H, epaisseur) {
  const r = ville.v.riviere;
  const g = new THREE.Group();
  const yEau = -0.55;
  const x0 = r.x - r.largeur / 2 - r.ondulation - 1.5, x1 = r.x + r.largeur / 2 + r.ondulation + 1.5;
  const pont = ville.v.routes.pont[1] * ville.v.tuile;

  // Lit de la rivière (sable et galets).
  const lit = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.3, H * 2), new THREE.MeshStandardMaterial({ color: '#c9b48a', roughness: 1 }));
  lit.position.set((x0 + x1) / 2, -epaisseur + 0.1, 0);
  lit.receiveShadow = true;
  g.add(lit);

  const geo = new THREE.PlaneGeometry(x1 - x0, H * 2 - 0.4, 24, 96);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      temps: { value: 0 }, cx: { value: r.x }, demi: { value: r.largeur / 2 }, ond: { value: r.ondulation }, pont: { value: pont },
      clair: { value: new THREE.Color('#7fd6d0') }, profond: { value: new THREE.Color('#2f9fb3') }, ecume: { value: new THREE.Color('#f4fffb') },
      ciel: { value: new THREE.Color('#e9f7ff') }
    },
    vertexShader: `varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform float temps, cx, demi, ond, pont; uniform vec3 clair, profond, ecume, ciel; varying vec3 vP;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        float f = smoothstep(5.0, 18.0, abs(vP.z - pont));
        float c = cx + ond * sin(vP.z * 0.075 + 0.8) * f;
        float d = abs(vP.x - c) / demi;           // 0 au milieu, 1 aux berges
        if (d > 1.06) discard;
        vec3 col = mix(profond, clair, smoothstep(0.15, 1.0, d));
        vec2 q = vec2(vP.x * 0.55, vP.z * 0.18 - temps * 0.9);
        float v = n(q * 2.0) * 0.6 + n(q * 5.0 + 3.0) * 0.4;
        float reflet = smoothstep(0.62, 0.78, v);
        col = mix(col, ciel, reflet * 0.45);
        float bord = smoothstep(0.78, 1.0, d) * (0.6 + 0.4 * n(vec2(vP.z * 0.8 - temps * 1.2, vP.x * 2.0)));
        col = mix(col, ecume, bord * 0.85);
        gl_FragColor = vec4(col, 0.93);
        #include <colorspace_fragment>
      }`
  });
  const eau = new THREE.Mesh(geo, mat);
  eau.position.set((x0 + x1) / 2, yEau, 0);
  g.add(eau);

  // Tranche d'eau visible sur les bords du diorama (effet maquette coupée).
  for (const s of [-1, 1]) {
    const c = ville.berge(s * H);
    const tranche = new THREE.Mesh(new THREE.PlaneGeometry(r.largeur + 0.6, epaisseur - 0.55), new THREE.MeshStandardMaterial({ color: '#3fb0c0', transparent: true, opacity: 0.85, roughness: 0.2 }));
    tranche.position.set(c, yEau - (epaisseur - 0.55) / 2, s * (H + 0.05));
    if (s < 0) tranche.rotation.y = Math.PI;
    g.add(tranche);
  }
  g.material = mat;
  return Object.assign(g, { material: mat });
}
