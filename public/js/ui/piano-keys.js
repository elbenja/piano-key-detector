import { keyboardLayout, noteName } from '../core/notes.js';

// A playable keyboard for pointers, Tab and arrow keys.
//
// `describe(note, black, whitesBefore)` returns what a key shows and is called:
// { name, label, letter }, all optional.
export class PianoKeys {
  #root;
  #describe;
  #onPress;
  #onRelease;
  #keys = new Map();
  #pressed = new Map(); // What presses each note: a pointer, a key or a computer-key code.
  #tabStop;

  constructor(root, { onPress, onRelease, describe = note => ({ label: noteName(note) }) }) {
    this.#root = root;
    this.#onPress = onPress;
    this.#onRelease = onRelease;
    this.#describe = describe;
    this.#listen();
  }

  // The notes that are pressed on screen.
  get pressedNotes() {
    return new Set(this.#pressed.values());
  }

  setRange(low, high, minimumWhites) {
    const { keys, whites } = keyboardLayout(low, high, minimumWhites);
    const first = keys[0].note;
    if (this.#keys.size === keys.length && this.#keys.has(first)) return;
    this.releaseAll();
    this.#keys.clear();
    this.#root.style.setProperty('--whites', whites);
    this.#root.classList.toggle('is-wide', whites > 14);
    this.#root.replaceChildren(...keys.map(key => this.#createKey(key)));
    this.#tabStop = this.#keys.has(60) ? 60 : first;
    this.#keys.get(this.#tabStop).tabIndex = 0;
  }

  // `inUse` limits which white keys look active. Without it they all do.
  render({ lit, wrong, inUse }) {
    for (const [note, key] of this.#keys) {
      key.classList.toggle('is-lit', lit.has(note));
      key.classList.toggle('is-wrong', lit.has(note) && note === wrong);
      key.classList.toggle('is-unused', Boolean(inUse) && !inUse.has(note));
    }
  }

  press(id, note) {
    if (this.#pressed.has(id) || !this.#keys.has(note)) return;
    const isNew = !this.pressedNotes.has(note);
    this.#pressed.set(id, note);
    if (isNew) this.#onPress(note);
  }

  release(id) {
    const note = this.#pressed.get(id);
    if (!this.#pressed.delete(id)) return;
    if (!this.pressedNotes.has(note)) this.#onRelease(note);
  }

  releaseAll() {
    for (const id of [...this.#pressed.keys()]) this.release(id);
  }

  // Where a key is in the window: its middle, at the top of the keyboard.
  // Without a note, the middle of the whole keyboard.
  locate(note) {
    const { left, width } = (this.#keys.get(note) ?? this.#root).getBoundingClientRect();
    return { x: left + width / 2, y: this.#root.getBoundingClientRect().top };
  }

  // The note on the nth white key, or on the black key just before it.
  noteAt(whitesBefore, black) {
    for (const [note, key] of this.#keys) {
      if (Number(key.dataset.at) === whitesBefore && key.classList.contains('is-black') === black) return note;
    }
  }

  #createKey({ note, black, whitesBefore }) {
    const { name = noteName(note), label = '', letter = '' } = this.#describe(note, black, whitesBefore);
    const key = document.createElement('button');
    key.type = 'button';
    key.className = black ? 'key is-black' : 'key';
    key.tabIndex = -1;
    key.dataset.note = note;
    key.dataset.at = whitesBefore;
    key.style.setProperty('--at', whitesBefore);
    key.setAttribute('aria-label', name);
    for (const [className, text] of [['key-letter', letter], ['key-label', label]]) {
      if (!text) continue;
      const span = document.createElement('span');
      span.className = className;
      span.textContent = text;
      key.append(span);
    }
    this.#keys.set(note, key);
    return key;
  }

  #moveFocus(note) {
    this.#keys.get(this.#tabStop).tabIndex = -1;
    this.#tabStop = note;
    const key = this.#keys.get(note);
    key.tabIndex = 0;
    key.focus({ preventScroll: true });
    key.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  #listen() {
    const root = this.#root;
    root.addEventListener('pointerdown', event => {
      const key = event.target.closest('.key');
      if (!key || event.button !== 0) return;
      event.preventDefault();
      key.setPointerCapture(event.pointerId);
      this.press(event.pointerId, Number(key.dataset.note));
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      root.addEventListener(name, event => this.release(event.pointerId));
    }

    root.addEventListener('keydown', event => {
      const notes = [...this.#keys.keys()];
      const index = notes.indexOf(this.#tabStop);
      const target = {
        ArrowLeft: notes[Math.max(0, index - 1)],
        ArrowRight: notes[Math.min(notes.length - 1, index + 1)],
        Home: notes[0],
        End: notes.at(-1),
      }[event.key];
      if (target !== undefined) {
        event.preventDefault();
        this.#moveFocus(target);
      } else if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        this.press(event.key, Number(event.target.dataset.note));
      }
    });
    root.addEventListener('keyup', event => this.release(event.key));
    root.addEventListener('focusout', () => {
      this.release(' ');
      this.release('Enter');
    });

    // Nothing reports a release once the page is in the background.
    window.addEventListener('blur', () => this.releaseAll());
    window.addEventListener('pagehide', () => this.releaseAll());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.releaseAll();
    });
  }
}
