import { HIGHEST_KEY, LOWEST_KEY, MIDDLE_C, isBlackKey, keyboardLayout } from '../core/notes.js';

const DEGREES = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6]; // Steps above C, with black keys as sharps.
const STEP = 4; // Pixels between neighboring staff positions.
const TOP_LINE_Y = 83;
const TOP_LINE_DEGREE = 38; // F5, the top line of the treble staff.
const SYMBOLS = '"Apple Symbols", "Segoe UI Symbol", serif';

const degreeOf = note => (Math.floor(note / 12) - 1) * 7 + DEGREES[note % 12];
const yFor = degree => TOP_LINE_Y + (TOP_LINE_DEGREE - degree) * STEP;

// A grand staff that puts each note directly below its key on a full keyboard.
export class Staff {
  #canvas;
  #context;
  #colors;
  #positions = new Map();
  #notes = [];
  #width = 0;

  constructor(canvas) {
    this.#canvas = canvas;
    this.#context = canvas.getContext('2d');
    const styles = getComputedStyle(canvas);
    const color = name => styles.getPropertyValue(name).trim();
    this.#colors = { ink: color('--ink'), line: color('--line-strong'), guide: color('--line'), accent: color('--accent-mark') };

    const { keys, whites } = keyboardLayout(LOWEST_KEY, HIGHEST_KEY);
    for (const { note, black, whitesBefore } of keys) {
      this.#positions.set(note, (whitesBefore + (black ? 0 : .5)) / whites);
    }
    new ResizeObserver(() => this.#resize()).observe(canvas);
  }

  render(notes) {
    this.#notes = notes;
    this.#draw();
  }

  #resize() {
    const pixels = devicePixelRatio || 1;
    this.#width = this.#canvas.clientWidth;
    this.#canvas.width = Math.round(this.#width * pixels);
    this.#canvas.height = Math.round(this.#canvas.clientHeight * pixels);
    this.#context.setTransform(pixels, 0, 0, pixels, 0, 0);
    this.#draw();
  }

  #line(x1, y1, x2, y2) {
    this.#context.beginPath();
    this.#context.moveTo(x1, y1);
    this.#context.lineTo(x2, y2);
    this.#context.stroke();
  }

  #draw() {
    if (!this.#width) return;
    const context = this.#context;
    context.clearRect(0, 0, this.#width, this.#canvas.clientHeight);
    context.lineWidth = 1;
    this.#drawLines();
    context.fillStyle = this.#colors.ink;
    context.font = `32px ${SYMBOLS}`;
    context.textBaseline = 'alphabetic';
    context.fillText('𝄞', 7, yFor(30));
    context.fillText('𝄢', 7, yFor(18) - 10);
    for (const note of this.#notes) this.#drawNote(note);
  }

  #drawLines() {
    const context = this.#context;
    context.setLineDash([2, 4]);
    for (let note = 24; note < HIGHEST_KEY; note += 12) {
      const x = Math.round(this.#positions.get(note) * this.#width) + .5;
      context.strokeStyle = note === MIDDLE_C ? this.#colors.accent : this.#colors.guide;
      this.#line(x, 4, x, 223);
    }
    context.setLineDash([]);
    context.strokeStyle = this.#colors.line;
    for (const top of [TOP_LINE_DEGREE, 26]) {
      for (let offset = 0; offset <= 8; offset += 2) {
        const y = Math.round(yFor(top - offset)) + .5;
        this.#line(0, y, this.#width, y);
      }
    }
  }

  #drawNote(note) {
    const context = this.#context;
    const degree = degreeOf(note);
    const x = this.#positions.get(note) * this.#width;
    const y = yFor(degree);
    const [low, high] = degree >= 28 ? [30, 38] : [18, 26];
    context.fillStyle = this.#colors.accent;
    context.strokeStyle = this.#colors.accent;

    for (let ledger = low - 2; ledger >= degree; ledger -= 2) this.#line(x - 6.5, yFor(ledger), x + 6.5, yFor(ledger));
    for (let ledger = high + 2; ledger <= degree; ledger += 2) this.#line(x - 6.5, yFor(ledger), x + 6.5, yFor(ledger));

    const stemUp = degree < (low + high) / 2;
    const stemX = x + (stemUp ? 4 : -4);
    this.#line(stemX, y, stemX, y + (stemUp ? -22 : 22));
    context.beginPath();
    context.ellipse(x, y, 4.9, 3.2, -.31, 0, Math.PI * 2);
    context.fill();
    if (isBlackKey(note)) {
      context.font = `13px ${SYMBOLS}`;
      context.fillText('♯', x - 11, y + 4);
    }
  }
}
