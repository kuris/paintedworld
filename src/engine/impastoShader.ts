import * as THREE from 'three'

/**
 * Shared global uniforms for World-Space Impasto rendering.
 * When u_impasto > 0, all 3D surfaces gain curvature/slope-aligned
 * thick oil brushstrokes, procedural bump normals, and soft silhouette sculpting
 * anchored in world space (zero screen-space swimming).
 */
export const impastoUniforms = {
  u_impasto: { value: 0.0 },
  u_time: { value: 0.0 },
}

const IMPASTO_VERT_HEADER = `
uniform float u_impasto;
varying vec3 vImpastoWorldPos;
varying vec3 vImpastoWorldNorm;

float impHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float impNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(impHash(i + vec3(0,0,0)), impHash(i + vec3(1,0,0)), f.x),
        mix(impHash(i + vec3(0,1,0)), impHash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(impHash(i + vec3(0,0,1)), impHash(i + vec3(1,0,1)), f.x),
        mix(impHash(i + vec3(0,1,1)), impHash(i + vec3(1,1,1)), f.x), f.y),
    f.z
  );
}
`

const IMPASTO_FRAG_HEADER = `
uniform float u_impasto;
varying vec3 vImpastoWorldPos;
varying vec3 vImpastoWorldNorm;

float impHash2(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float impNoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(impHash2(i), impHash2(i + vec2(1.0, 0.0)), f.x),
    mix(impHash2(i + vec2(0.0, 1.0)), impHash2(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

// World-space directional impasto brushstroke field aligned to surface normal/slope
vec2 impastoStrokeField(vec3 wp, vec3 wn) {
  // Choose tangent axes based on surface orientation (vertical walls vs sloped roofs/hills)
  vec3 upRef = abs(wn.y) > 0.72 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 tangent = normalize(cross(upRef, wn));
  vec3 bitangent = normalize(cross(wn, tangent));

  // Project world position onto surface-local stroke coordinates
  float u = dot(wp, tangent);
  float v = dot(wp, bitangent);

  // Subtle organic waviness so strokes curve with the form
  float curve = impNoise2(vec2(u * 0.45, v * 0.45)) * 1.4;
  vec2 st = vec2(u * 1.35 + curve, v * 4.2);

  // Multi-layered thick paint dabs
  float dab1 = impNoise2(st);
  float dab2 = impNoise2(st * 1.85 + vec2(4.3, 1.7));
  float height = dab1 * 0.62 + dab2 * 0.38;

  // Finite-difference derivative along stroke width for procedural impasto bump
  float dabBump = impNoise2(st + vec2(0.0, 0.14)) * 0.62 + impNoise2((st + vec2(0.0, 0.14)) * 1.85 + vec2(4.3, 1.7)) * 0.38;
  return vec2(height, (dabBump - height) * 7.5);
}
`

/**
 * Enhances any MeshStandardMaterial with World-Space Impasto:
 * - Softens straight silhouettes in vertex shader
 * - Adds directional world-space thick paint dabs & procedural bump normal in fragment shader
 */
export function applyImpastoShader(
  mat: THREE.MeshStandardMaterial,
  options?: { silhouetteAmp?: number; strokeScale?: number }
): THREE.MeshStandardMaterial {
  const silAmp = options?.silhouetteAmp ?? 0.045
  const prevCompile = mat.onBeforeCompile

  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer)

    shader.uniforms.u_impasto = impastoUniforms.u_impasto
    shader.uniforms.u_time = impastoUniforms.u_time

    shader.vertexShader =
      IMPASTO_VERT_HEADER +
      shader.vertexShader
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          if (u_impasto > 0.001) {
            vec4 tmpWp = modelMatrix * vec4(transformed, 1.0);
            float silDisp = (impNoise(tmpWp.xyz * 2.2) - 0.5) * ${silAmp.toFixed(4)} * u_impasto;
            transformed += normal * silDisp;
          }`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vImpastoWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vImpastoWorldNorm = normalize(mat3(modelMatrix) * objectNormal);`
        )

    shader.fragmentShader =
      IMPASTO_FRAG_HEADER +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec2 impData = vec2(0.5, 0.0);
          if (u_impasto > 0.001) {
            impData = impastoStrokeField(vImpastoWorldPos, normalize(vImpastoWorldNorm));
            float paintVar = (impData.x - 0.5) * 2.0;
            // Warm ochre/cream vs deep cobalt-teal layered paint mixing
            vec3 warmTint = vec3(1.14, 1.07, 0.88);
            vec3 coolTint = vec3(0.84, 0.92, 1.14);
            vec3 layered = diffuseColor.rgb * mix(coolTint, warmTint, clamp(impData.x, 0.0, 1.0));
            diffuseColor.rgb = mix(diffuseColor.rgb, layered, 0.72 * u_impasto);
            diffuseColor.rgb += paintVar * 0.065 * u_impasto;
          }`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          if (u_impasto > 0.001) {
            vec3 wn = normalize(vImpastoWorldNorm);
            vec3 upRef = abs(wn.y) > 0.72 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
            vec3 tang = normalize(cross(upRef, wn));
            vec3 bitang = normalize(cross(wn, tang));
            vec3 bumpWorld = (tang * 0.35 + bitang * 0.95) * impData.y * 0.24 * u_impasto;
            normal = normalize(normal + (viewMatrix * vec4(bumpWorld, 0.0)).xyz);
          }`
        )
  }
  mat.customProgramCacheKey = () => `impasto-${silAmp}`
  return mat
}
