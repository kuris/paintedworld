import * as THREE from 'three'
import type { RenderStyle } from './types'

const FULLSCREEN_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

// Pass 1: Structure Tensor (Sobel luminance gradients -> E, F, G)
const TENSOR_FRAG = `
uniform sampler2D tDiffuse;
uniform vec2 u_texelSize;
varying vec2 vUv;

float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

void main() {
  vec2 d = u_texelSize;
  float tl = luma(texture2D(tDiffuse, vUv + vec2(-d.x,  d.y)).rgb);
  float tc = luma(texture2D(tDiffuse, vUv + vec2( 0.0,  d.y)).rgb);
  float tr = luma(texture2D(tDiffuse, vUv + vec2( d.x,  d.y)).rgb);
  float ml = luma(texture2D(tDiffuse, vUv + vec2(-d.x,  0.0)).rgb);
  float mr = luma(texture2D(tDiffuse, vUv + vec2( d.x,  0.0)).rgb);
  float bl = luma(texture2D(tDiffuse, vUv + vec2(-d.x, -d.y)).rgb);
  float bc = luma(texture2D(tDiffuse, vUv + vec2( 0.0, -d.y)).rgb);
  float br = luma(texture2D(tDiffuse, vUv + vec2( d.x, -d.y)).rgb);

  float gx = (-tl + tr - 2.0 * ml + 2.0 * mr - bl + br) * 0.25;
  float gy = (-tl - 2.0 * tc - tr + bl + 2.0 * bc + br) * 0.25;

  gl_FragColor = vec4(gx * gx, gx * gy, gy * gy, 1.0);
}
`

// Pass 2: Anisotropic Kuwahara + Directional Impasto + Painterly Color Mixing + Canvas Weave
const PAINTERLY_FRAG = `
uniform sampler2D tDiffuse;
uniform sampler2D tTensor;
uniform vec2 u_texelSize;
uniform vec2 u_resolution;
uniform int u_style;       // 0 = classic, 1 = storybook, 2 = oil
uniform float u_intensity; // 0.0 .. 1.0
uniform float u_time;
varying vec2 vUv;

float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

vec3 acesToneMap(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

vec3 linearToSrgb(vec3 c) {
  return pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
}

// Compute smoothed structure tensor orientation & anisotropy
void getOrientation(out float angle, out float aniso) {
  vec2 d = u_texelSize * 2.0;
  vec3 t = vec3(0.0);
  t += texture2D(tTensor, vUv).rgb * 0.25;
  t += texture2D(tTensor, vUv + vec2( d.x,  0.0)).rgb * 0.125;
  t += texture2D(tTensor, vUv + vec2(-d.x,  0.0)).rgb * 0.125;
  t += texture2D(tTensor, vUv + vec2( 0.0,  d.y)).rgb * 0.125;
  t += texture2D(tTensor, vUv + vec2( 0.0, -d.y)).rgb * 0.125;
  t += texture2D(tTensor, vUv + vec2( d.x,  d.y)).rgb * 0.0625;
  t += texture2D(tTensor, vUv + vec2(-d.x,  d.y)).rgb * 0.0625;
  t += texture2D(tTensor, vUv + vec2( d.x, -d.y)).rgb * 0.0625;
  t += texture2D(tTensor, vUv + vec2(-d.x, -d.y)).rgb * 0.0625;

  float E = t.r;
  float F = t.g;
  float G = t.b;
  float diff = E - G;
  float disc = sqrt(diff * diff + 4.0 * F * F);
  float lambda1 = 0.5 * (E + G + disc);
  float lambda2 = 0.5 * (E + G - disc);

  // Tangent direction perpendicular to gradient
  angle = 0.5 * atan(2.0 * F, diff) + 1.5707963;
  aniso = (lambda1 + lambda2 > 1e-5) ? (lambda1 - lambda2) / (lambda1 + lambda2) : 0.0;
}

// 4-quadrant Anisotropic Kuwahara Filter aligned to local surface/edge orientation
vec4 anisotropicKuwahara(float angle, float aniso, float radius) {
  float cosA = cos(angle);
  float sinA = sin(angle);
  mat2 rot = mat2(cosA, -sinA, sinA, cosA);

  float stretch = 1.0 + aniso * 0.85;
  float squeeze = 1.0 / stretch;

  vec3 mean[4];
  vec3 sqMean[4];
  float cnt[4];
  for (int k = 0; k < 4; k++) {
    mean[k] = vec3(0.0);
    sqMean[k] = vec3(0.0);
    cnt[k] = 0.0;
  }

  // Sample 4 oriented quadrants (5x5 taps for crisp 60fps performance)
  for (int j = -2; j <= 2; j++) {
    for (int i = -2; i <= 2; i++) {
      vec2 p = vec2(float(i), float(j)) * (radius / 2.0);
      vec2 sp = rot * vec2(p.x * stretch, p.y * squeeze);
      vec3 c = texture2D(tDiffuse, vUv + sp * u_texelSize).rgb;

      int q = (i >= 0 ? 1 : 0) + (j >= 0 ? 2 : 0);
      mean[q] += c;
      sqMean[q] += c * c;
      cnt[q] += 1.0;
    }
  }

  vec3 outCol = vec3(0.0);
  float totalW = 0.0;
  float minVar = 1e6;
  float maxVar = 0.0;

  for (int k = 0; k < 4; k++) {
    vec3 m = mean[k] / max(1.0, cnt[k]);
    vec3 v = max(vec3(0.0), sqMean[k] / max(1.0, cnt[k]) - m * m);
    float var = dot(v, vec3(0.3, 0.59, 0.11));
    minVar = min(minVar, var);
    maxVar = max(maxVar, var);
    float w = 1.0 / pow(var + 0.006, 2.2);
    outCol += m * w;
    totalW += w;
  }

  return vec4(outCol / max(1e-5, totalW), clamp((maxVar - minVar) * 18.0, 0.0, 1.0));
}

void main() {
  vec3 raw = texture2D(tDiffuse, vUv).rgb;
  vec3 classic = linearToSrgb(acesToneMap(raw * 1.08));

  if (u_style == 0 || u_intensity <= 0.001) {
    gl_FragColor = vec4(classic, 1.0);
    return;
  }

  // Impasto mode (u_style == 3): world-space brushstrokes & bump normals already sculpted in 3D;
  // bypass Kuwahara smoothing and screen-space noise, applying only subtle warm/cool oil grading.
  if (u_style == 3) {
    float lumImp = luma(classic);
    vec3 warmGold = vec3(1.06, 1.01, 0.89);
    vec3 coolCobalt = vec3(0.86, 0.93, 1.12);
    vec3 graded = classic * mix(coolCobalt, warmGold, smoothstep(0.16, 0.78, lumImp));
    graded = mix(vec3(lumImp), graded, 1.0 + 0.14 * u_intensity);
    gl_FragColor = vec4(clamp(mix(classic, graded, u_intensity), 0.0, 1.0), 1.0);
    return;
  }

  float angle, aniso;
  getOrientation(angle, aniso);

  float radius = (u_style == 2) ? (2.2 + u_intensity * 3.0) : (1.6 + u_intensity * 1.8);
  vec4 kuwahara = anisotropicKuwahara(angle, aniso, radius);
  vec3 paintLinear = kuwahara.rgb;

  // Directional oil brushstroke hatching aligned to surface orientation
  vec2 px = vUv * u_resolution;
  vec2 rotPx = vec2(
    px.x * cos(angle) + px.y * sin(angle),
    -px.x * sin(angle) + px.y * cos(angle)
  );
  float brushStroke = noise2(vec2(rotPx.x * 0.045, rotPx.y * 0.22 + u_time * 0.015));
  float strokeRidge = (brushStroke - 0.5) * 2.0;

  // Fine linen canvas weave
  float weaveX = sin(px.x * 0.85);
  float weaveY = sin(px.y * 0.85);
  float canvasTooth = (weaveX * weaveY) * 0.012;

  vec3 painted = acesToneMap(paintLinear * 1.08);
  float lum = luma(painted);

  if (u_style == 1) {
    // Storybook: warm gouache layering + soft cobalt-ink edge accents
    vec3 quantized = floor(painted * 14.0 + 0.5) / 14.0;
    painted = mix(painted, quantized, 0.28 * u_intensity);
    painted += strokeRidge * 0.03 * u_intensity + canvasTooth * 0.7;
    // Soft blue-violet contour on high anisotropy edges
    float edge = smoothstep(0.45, 0.92, aniso) * kuwahara.a;
    painted = mix(painted, vec3(0.09, 0.17, 0.42), edge * 0.22 * u_intensity);
  } else {
    // Oil Painting: rich impasto ridges, warm/cool painterly color mixing, multi-layer sheen
    vec3 warmGold = vec3(1.06, 1.01, 0.88);
    vec3 coolCobalt = vec3(0.84, 0.92, 1.14);
    vec3 colorMixed = painted * mix(coolCobalt, warmGold, smoothstep(0.18, 0.78, lum));
    painted = mix(painted, colorMixed, 0.65 * u_intensity);

    // Impasto brush ridge highlights (stronger in mid-to-bright Van Gogh strokes)
    painted += strokeRidge * (0.024 + 0.022 * lum) * u_intensity;
    painted += canvasTooth * (0.5 + 0.5 * lum) * u_intensity;

    // Gentle multi-layer pigment richness
    float satBoost = 1.0 + 0.18 * u_intensity;
    painted = mix(vec3(lum), painted, satBoost);
  }

  vec3 finalSrgb = linearToSrgb(clamp(painted, 0.0, 1.0));
  gl_FragColor = vec4(mix(classic, finalSrgb, u_intensity), 1.0);
}
`

export class PainterlyPostProcessor {
  private renderer: THREE.WebGLRenderer
  private sceneTarget: THREE.WebGLRenderTarget
  private tensorTarget: THREE.WebGLRenderTarget
  private orthoCam: THREE.OrthographicCamera
  private quadGeo: THREE.PlaneGeometry
  private tensorScene: THREE.Scene
  private tensorMat: THREE.ShaderMaterial
  private paintScene: THREE.Scene
  private paintMat: THREE.ShaderMaterial

  constructor(renderer: THREE.WebGLRenderer, width: number, height: number) {
    this.renderer = renderer
    const dpr = renderer.getPixelRatio()
    const pw = Math.max(1, Math.floor(width * dpr))
    const ph = Math.max(1, Math.floor(height * dpr))

    this.sceneTarget = new THREE.WebGLRenderTarget(pw, ph, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
    })

    // Half-resolution structure tensor target for smooth coherent brush orientation & 60fps
    this.tensorTarget = new THREE.WebGLRenderTarget(Math.max(1, Math.floor(pw * 0.5)), Math.max(1, Math.floor(ph * 0.5)), {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
    })

    this.orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.quadGeo = new THREE.PlaneGeometry(2, 2)

    this.tensorMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: TENSOR_FRAG,
      uniforms: {
        tDiffuse: { value: this.sceneTarget.texture },
        u_texelSize: { value: new THREE.Vector2(1 / pw, 1 / ph) },
      },
      depthTest: false,
      depthWrite: false,
    })
    this.tensorScene = new THREE.Scene()
    this.tensorScene.add(new THREE.Mesh(this.quadGeo, this.tensorMat))

    this.paintMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: PAINTERLY_FRAG,
      uniforms: {
        tDiffuse: { value: this.sceneTarget.texture },
        tTensor: { value: this.tensorTarget.texture },
        u_texelSize: { value: new THREE.Vector2(1 / pw, 1 / ph) },
        u_resolution: { value: new THREE.Vector2(pw, ph) },
        u_style: { value: 2 },
        u_intensity: { value: 0.85 },
        u_time: { value: 0 },
      },
      depthTest: false,
      depthWrite: false,
    })
    this.paintScene = new THREE.Scene()
    this.paintScene.add(new THREE.Mesh(this.quadGeo, this.paintMat))
  }

  setStyle(style: RenderStyle): void {
    this.paintMat.uniforms.u_style.value =
      style === 'classic' ? 0 : style === 'storybook' ? 1 : style === 'oil' ? 2 : 3
  }

  setIntensity(intensity01: number): void {
    this.paintMat.uniforms.u_intensity.value = Math.max(0, Math.min(1, intensity01))
  }

  setSize(width: number, height: number): void {
    const dpr = this.renderer.getPixelRatio()
    const pw = Math.max(1, Math.floor(width * dpr))
    const ph = Math.max(1, Math.floor(height * dpr))
    this.sceneTarget.setSize(pw, ph)
    this.tensorTarget.setSize(Math.max(1, Math.floor(pw * 0.5)), Math.max(1, Math.floor(ph * 0.5)))
    this.tensorMat.uniforms.u_texelSize.value.set(1 / pw, 1 / ph)
    this.paintMat.uniforms.u_texelSize.value.set(1 / pw, 1 / ph)
    this.paintMat.uniforms.u_resolution.value.set(pw, ph)
  }

  render(scene: THREE.Scene, camera: THREE.Camera, time: number): void {
    this.paintMat.uniforms.u_time.value = time

    // 1. Render 3D scene into offscreen HDR buffer
    const prevAutoClear = this.renderer.autoClear
    this.renderer.autoClear = true
    this.renderer.setRenderTarget(this.sceneTarget)
    this.renderer.render(scene, camera)

    // 2. Compute Structure Tensor only when Storybook or Oil style is active
    const st = this.paintMat.uniforms.u_style.value
    if ((st === 1 || st === 2) && this.paintMat.uniforms.u_intensity.value > 0.001) {
      this.renderer.setRenderTarget(this.tensorTarget)
      this.renderer.render(this.tensorScene, this.orthoCam)
    }

    // 3. Render Anisotropic Kuwahara + Oil Impasto composite to screen
    this.renderer.setRenderTarget(null)
    this.renderer.render(this.paintScene, this.orthoCam)
    this.renderer.autoClear = prevAutoClear
  }

  dispose(): void {
    this.sceneTarget.dispose()
    this.tensorTarget.dispose()
    this.quadGeo.dispose()
    this.tensorMat.dispose()
    this.paintMat.dispose()
  }
}
