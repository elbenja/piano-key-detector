import { FRAGMENT_SHADER, MAX_HITS, VERTEX_SHADER } from './backdrop-shader.js';

const MAX_SCALE = 1; // The picture is soft, so sharper screens don't need more pixels.
const DRIFT = 1.0; // How fast the smoke moves when nothing sounds.
const DRIFT_FROM_SOUND = .8; // What the loudest playing adds to it.

// The moving background. It reacts to notes and not to a microphone, so it
// works the same for a MIDI piano, whose sound never reaches the browser.
// Without WebGL, the page keeps its plain background color.
export class Backdrop {
  #canvas;
  #gl;
  #uniforms;
  #hits = [];
  #hitData = new Float32Array(MAX_HITS * 4);
  #flow = 20;
  #level = 0;
  #lastFrame = performance.now();
  #reduced = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(canvas) {
    this.#canvas = canvas;
    this.#start();
    canvas.addEventListener('webglcontextlost', event => event.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => this.#start(false));
  }

  // A note at a place in the window, with a force from 0 to 1.
  strike({ x, y }, force, delay = 0) {
    this.#hits.push({ x, y, force, at: performance.now() + delay });
    this.#hits = this.#hits.slice(-MAX_HITS);
  }

  // One wave across the whole width, for a finished phrase.
  sweep(y) {
    for (let i = 0; i < 5; i++) this.strike({ x: innerWidth * (.1 + .2 * i), y }, .55, i * 90);
  }

  #start(loop = true) {
    const gl = this.#gl = this.#canvas.getContext('webgl', { antialias: false });
    if (!gl) return;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX_SHADER], [gl.FRAGMENT_SHADER, FRAGMENT_SHADER]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('The background could not start.', gl.getProgramInfoLog(program));
      return;
    }
    gl.useProgram(program);

    // One triangle that covers the canvas.
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, 'corner');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

    this.#uniforms = Object.fromEntries(['uSize', 'uScale', 'uFlow', 'uLevel', 'uHits']
      .map(name => [name, gl.getUniformLocation(program, name)]));
    if (loop) requestAnimationFrame(now => this.#draw(now));
  }

  #draw(now) {
    const gl = this.#gl;
    const seconds = Math.min(.05, (now - this.#lastFrame) / 1000);
    this.#lastFrame = now;
    this.#resize();

    let sounding = 0;
    this.#hitData.fill(-1);
    this.#hits.forEach(({ x, y, at, force }, index) => {
      const age = (now - at) / 1000;
      if (age < 0) return;
      sounding += force * Math.exp(-age * 1.4);
      // With reduced motion the shade still follows the sound, but nothing travels.
      if (!this.#reduced.matches) this.#hitData.set([x, y, age, force], index * 4);
    });
    this.#level += (Math.min(1, sounding) - this.#level) * Math.min(1, seconds * 9);
    if (!this.#reduced.matches) this.#flow += seconds * (DRIFT + this.#level * DRIFT_FROM_SOUND);

    gl.uniform2f(this.#uniforms.uSize, this.#canvas.width, this.#canvas.height);
    gl.uniform1f(this.#uniforms.uScale, this.#scale);
    gl.uniform1f(this.#uniforms.uFlow, this.#flow);
    gl.uniform1f(this.#uniforms.uLevel, this.#level);
    gl.uniform4fv(this.#uniforms.uHits, this.#hitData);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    requestAnimationFrame(next => this.#draw(next));
  }

  get #scale() {
    return Math.min(MAX_SCALE, devicePixelRatio || 1);
  }

  #resize() {
    const width = Math.round(this.#canvas.clientWidth * this.#scale);
    const height = Math.round(this.#canvas.clientHeight * this.#scale);
    if (this.#canvas.width === width && this.#canvas.height === height) return;
    this.#canvas.width = width;
    this.#canvas.height = height;
    this.#gl.viewport(0, 0, width, height);
  }
}
