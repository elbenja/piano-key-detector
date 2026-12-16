import { LOWEST_KEY, noteName } from '../core/notes.js';

// The three lowest keys of an 88-key piano. The black one comes last, so it is drawn on top.
const KEYS = [
  { note: LOWEST_KEY, shape: 'x="1" y="1" width="12" height="22" rx="2"' },
  { note: LOWEST_KEY + 2, shape: 'x="13" y="1" width="12" height="22" rx="2"' },
  { note: LOWEST_KEY + 1, shape: 'class="is-black" x="9" y="1" width="8" height="13" rx="1.5"' },
];

const draw = target => `
  <svg width="26" height="24" viewBox="0 0 26 24" role="img" aria-label="${noteName(target)}">
    ${KEYS.map(({ note, shape }) => `<rect ${shape}${note === target ? ' data-target' : ''}/>`).join('')}
  </svg>`;

// Shows which piano key runs each shortcut. Each shortcut is { note, label }.
export class ShortcutHints {
  #intro;
  #badges = new Map();

  constructor(root, shortcuts) {
    root.classList.add('shortcuts');
    root.innerHTML = '<p></p><ul></ul>';
    this.#intro = root.querySelector('p');
    for (const { note, label } of shortcuts) {
      const badge = document.createElement('li');
      badge.innerHTML = draw(note);
      badge.append(label);
      root.querySelector('ul').append(badge);
      this.#badges.set(note, badge);
    }
  }

  // `held` lights the badges whose key is down. `unavailable` dims those that do nothing now.
  render({ connected, held, unavailable }) {
    this.#intro.textContent = connected ? 'Lowest keys on your piano' : 'Connect your piano to use its lowest keys';
    for (const [note, badge] of this.#badges) {
      badge.classList.toggle('is-lit', held.has(note));
      badge.classList.toggle('is-unavailable', unavailable.has(note));
    }
  }
}
