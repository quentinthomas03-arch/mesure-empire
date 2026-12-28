// 1.4 : matière des surfaces. Un petit complément de shader partagé : grain des murs, bardage, rangs de tuiles,
// pelouse sans répétition, ombre au pied des façades, et neige sur tout ce qui regarde le ciel.
// Rien à charger : tout est calculé à partir de la position dans la ville.
import * as THREE from 'three';

export const SAISON = { neige: { value: 0 }, temps: { value: 0 }, herbeA: { value: new THREE.Color('#7fb45a') }, herbeB: { value: new THREE.Color('#a3c96c') }, herbeC: { value: new THREE.Color('#5f9a4c') } };

const BRUIT = `
uniform float uNeige; varying vec3 vMonde; varying vec3 vNormeM;
float hasardM(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float bruitM(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hasardM(i), hasardM(i + vec2(1.0, 0.0)), f.x), mix(hasardM(i + vec2(0.0, 1.0)), hasardM(i + vec2(1.0, 1.0)), f.x), f.y); }
// Trait fin qui s'efface tout seul quand on s'éloigne (pas de scintillement).
float traitM(float x, float ep){ float w = fwidth(x); float d = abs(fract(x - 0.5) - 0.5); return (1.0 - smoothstep(ep, ep + w * 1.5, d)) * (1.0 - smoothstep(0.15, 0.45, w)); }
`;
// Au sol, la neige laisse des plaques d'herbe aux bords doux ; sur un toit, elle fait une couche régulière.
const NEIGE = (force, toit = false) => `
  { vec2 pn = vMonde.xz + 1.6 * vec2(bruitM(vMonde.xz * 0.6 + 3.0), bruitM(vMonde.xz * 0.6 + 9.0));
    float b = bruitM(pn * 0.21) * 0.62 + bruitM(pn * 0.83 + 4.0) * 0.25 + bruitM(vMonde.zx * 3.1) * 0.13;
    float c = ${toit ? 'smoothstep(0.50, 0.62, b + (uNeige - 0.6) * 0.5)' : 'smoothstep(0.70 - uNeige * 0.40, 0.92 - uNeige * 0.40, b * 0.8 + 0.2)'} * smoothstep(0.35, 0.75, N.y) * step(0.01, uNeige);
    diffuseColor.rgb = mix(diffuseColor.rgb, (0.94 + 0.12 * b) * vec3(0.80, 0.88, 0.97), c * ${force}); }`;
const DEBUT = 'vec3 N = normalize(vNormeM); float u = abs(N.x) > abs(N.z) ? vMonde.z : vMonde.x; float mur = 1.0 - smoothstep(0.25, 0.5, abs(N.y));';
const PIED = 'diffuseColor.rgb *= 1.0 - mur * 0.24 * (1.0 - smoothstep(0.2, 2.6, vMonde.y)); diffuseColor.rgb *= 1.0 + mur * 0.05 * (bruitM(vec2(u * 1.3, vMonde.y * 1.3)) - 0.5) + mur * 0.07 * (bruitM(vec2(u, vMonde.y) * 0.35) - 0.5);';
const GENRES = {
  // Enduit : grain léger et joints de façade espacés.
  commercial: DEBUT + PIED + 'float jt = max(traitM(vMonde.y / 0.62, 0.02), traitM(u / 1.24 + 0.5 * floor(vMonde.y / 0.62), 0.012)); diffuseColor.rgb *= 1.0 - mur * 0.10 * jt; diffuseColor.rgb *= 1.0 - 0.07 * (1.0 - mur) * bruitM(vMonde.xz * 1.6);' + NEIGE('0.88', true),
  // Bardage métallique : nervures verticales sur les murs, dans le sens de la pente sur les toits.
  industrial: DEBUT + PIED + 'float nv = abs(fract(u * 1.6) - 0.5) * 2.0; float w0 = fwidth(u * 1.6); diffuseColor.rgb *= 1.0 + mur * (smoothstep(0.15, 0.85, nv) - 0.5) * 0.15 * (1.0 - smoothstep(0.2, 0.6, w0)); diffuseColor.rgb *= 1.0 - 0.08 * (1.0 - mur) * bruitM(vMonde.xz * 1.2);' + NEIGE('0.88', true),
  // Maisons : crépi, et rangs de tuiles décalés sur les pentes.
  suburban: DEBUT + PIED + 'float pente = smoothstep(0.3, 0.5, N.y) * (1.0 - smoothstep(0.93, 0.98, N.y)); float rg = vMonde.y / 0.2; float tu = abs(N.x) > abs(N.z) ? vMonde.z : vMonde.x; float f1 = 1.0 - smoothstep(0.25, 0.7, fwidth(rg)); diffuseColor.rgb *= 1.0 - pente * f1 * (0.30 * smoothstep(0.55, 1.0, fract(rg)) + 0.16 * traitM(tu / 0.42 + 0.5 * floor(rg), 0.05)); diffuseColor.rgb *= 1.0 + pente * 0.22 * (hasardM(floor(vec2(tu / 0.42 + 0.5 * floor(rg), rg))) - 0.5);' + NEIGE('0.92', true),
  objet: 'vec3 N = normalize(vNormeM);' + NEIGE('0.8', true),
  sol: 'vec3 N = normalize(vNormeM); diffuseColor.rgb *= 0.94 + 0.12 * bruitM(vMonde.xz * 0.7);' + NEIGE('0.07'),
  // Pelouse : grandes plages, touffes et brins, sans motif qui se répète.
  herbe: `vec3 N = normalize(vNormeM);
    float g1 = bruitM(vMonde.xz * 0.075), g2 = bruitM(vMonde.xz * 0.33 + 7.0), g3 = bruitM(vMonde.xz * 1.9), g4 = bruitM(vMonde.xz * vec2(9.0, 5.0));
    vec3 hb = mix(uHerbeA, uHerbeB, smoothstep(0.3, 0.75, g1 * 0.6 + g2 * 0.4)); hb = mix(hb, uHerbeC, smoothstep(0.55, 0.85, g2 * 0.55 + g3 * 0.45) * 0.55);
    float fin = 1.0 - smoothstep(0.2, 0.9, fwidth(vMonde.x) * 5.0); hb *= 1.0 + (g4 - 0.5) * 0.16 * fin + (g3 - 0.5) * 0.08; diffuseColor.rgb *= hb;` + NEIGE('0.95'),
  feuillage: `vec3 N = normalize(vNormeM); float lf = bruitM(vMonde.xz * 3.1 + vMonde.y * 2.3) * 0.6 + bruitM(vec2(vMonde.x - vMonde.y, vMonde.z + vMonde.y) * 5.5) * 0.4; diffuseColor.rgb *= 0.74 + 0.52 * lf;` + NEIGE('0.6')
};

const faits = new WeakSet();
export function matiere(m, genre, vent = 0) {
  if (Array.isArray(m)) { m.forEach((x) => matiere(x, genre, vent)); return m; }
  if (!m || faits.has(m) || !GENRES[genre] || !m.isMeshStandardMaterial) return m;
  faits.add(m); m.userData.matiere = genre;
  m.onBeforeCompile = (s) => {
    s.uniforms.uNeige = SAISON.neige; s.uniforms.uTemps = SAISON.temps;
    if (genre === 'herbe') { s.uniforms.uHerbeA = SAISON.herbeA; s.uniforms.uHerbeB = SAISON.herbeB; s.uniforms.uHerbeC = SAISON.herbeC; }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMonde; varying vec3 vNormeM; uniform float uTemps;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        mat4 mM = modelMatrix;
        #ifdef USE_INSTANCING
          mM = modelMatrix * instanceMatrix;
        #endif
        ${vent ? `{ vec3 pB = mM[3].xyz; transformed.xz += vec2(sin(uTemps * 1.3 + pB.x * 0.4 + position.y * 2.0), cos(uTemps * 1.1 + pB.z * 0.4)) * position.y * position.y * ${vent.toFixed(4)}; }` : ''}
        vMonde = (mM * vec4(transformed, 1.0)).xyz; vNormeM = mat3(mM) * normal;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + (genre === 'herbe' ? 'uniform vec3 uHerbeA; uniform vec3 uHerbeB; uniform vec3 uHerbeC;\n' : '') + BRUIT).replace('#include <color_fragment>', '#include <color_fragment>\n{ ' + GENRES[genre] + ' }');
  };
  m.customProgramCacheKey = () => 'matiere-' + genre + vent;
  m.needsUpdate = true; return m;
}
