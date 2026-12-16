import { hop, pop, shake } from './motion.js';

// One dot for each note of the phrase. They fill as the answer goes right.
export class PhraseDots {
  #root;
  #onPreview;
  #last = {};

  constructor(root, { onPreview }) {
    this.#root = root;
    this.#onPreview = onPreview;
  }

  render({ noteCount, matched, showing, misses, phase }) {
    if (this.#root.childElementCount !== noteCount) {
      this.#root.replaceChildren(...Array.from({ length: noteCount }, (_, index) => this.#createDot(index)));
    }
    const last = this.#last;
    [...this.#root.children].forEach((dot, index) => {
      dot.disabled = phase !== 'answer';
      dot.classList.toggle('is-matched', index < matched);
      dot.classList.toggle('is-sounding', index === showing);
      if (phase === 'complete' && last.phase !== 'complete') hop(dot, index * 55);
      else if (showing !== last.showing && index === showing) pop(dot);
      else if (matched > last.matched && index === matched - 1) pop(dot);
    });
    if (misses > last.misses) shake(this.#root);
    this.#last = { matched, showing, misses, phase };
  }

  #createDot(index) {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'dot';
    dot.setAttribute('aria-label', `Play note ${index + 1}`);
    dot.addEventListener('click', () => this.#onPreview(index));
    return dot;
  }
}
