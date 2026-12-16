export const MAX_HITS = 10;

export const VERTEX_SHADER = `
attribute vec2 corner;
void main() { gl_Position = vec4(corner, 0., 1.); }`;

// Gray silk that drifts on its own. Each note sends a ring through it: a dark
// crest with a bright wake, so that it shows on light and dark folds alike.
export const FRAGMENT_SHADER = `
precision highp float;

uniform vec2 uSize;        // Canvas size in pixels.
uniform float uScale;      // Canvas pixels per CSS pixel.
uniform float uFlow;       // Drift. It runs faster while notes sound.
uniform float uLevel;      // How much is sounding, from 0 to 1.
uniform vec4 uHits[${MAX_HITS}]; // x and y in CSS pixels, age in seconds (negative if unused), force.

const vec3 LIGHT = vec3(.965, .970, .977);
const vec3 DARK = vec3(.560, .595, .640);
const float RING = .4; // How dark the rings are: 0 hides them, 1 reaches DARK.

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 cell = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(hash(cell), hash(cell + vec2(1., 0.)), f.x),
    mix(hash(cell + vec2(0., 1.)), hash(cell + 1.), f.x), f.y);
}

float layeredNoise(vec2 p) {
  float sum = 0., weight = .5;
  for (int i = 0; i < 4; i++) {
    sum += weight * noise(p);
    p = p * 2.03 + 17.;
    weight *= .5;
  }
  return sum;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) / uScale;

  vec2 push = vec2(0.);
  float ring = 0.;
  for (int i = 0; i < ${MAX_HITS}; i++) {
    vec4 hit = uHits[i];
    if (hit.z < 0.) continue;
    vec2 away = p - hit.xy;
    float far = length(away);
    float front = (far - hit.z * 620.) / (46. + hit.z * 50.);
    float strength = hit.w * exp(-hit.z * .9);
    float crest = strength * exp(-front * front);
    float wake = strength * exp(-(front + 1.9) * (front + 1.9));
    push += away / max(far, 1.) * crest * 110.;
    ring += crest - .6 * wake;
  }

  vec2 q = (p - push) / 420.;
  vec2 warp = vec2(layeredNoise(q + uFlow * .10), layeredNoise(q + 9. - uFlow * .08));
  float folds = smoothstep(.30, .74, layeredNoise(q + 1.7 * warp));
  float shade = folds * (.50 + .25 * uLevel) + clamp(ring, -.7, 1.2) * RING;

  // Grain hides the banding that smooth grays show.
  float grain = (hash(gl_FragCoord.xy) - .5) / 90.;
  gl_FragColor = vec4(mix(LIGHT, DARK, clamp(shade, 0., 1.)) + grain, 1.);
}`;
