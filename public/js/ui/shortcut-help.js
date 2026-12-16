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

const ICON = `
  <svg class="icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9.5h.01M10 9.5h.01M14 9.5h.01M18 9.5h.01M6 14.5h.01M18 14.5h.01M9.5 14.5h5"/>
  </svg>`;

// A button that opens the list of shortcuts. Each shortcut is
// { label, note, caps }, where `caps` names its computer keys.
export class ShortcutHelp {
  #root;

  // `root` is a <details> element.
  constructor(root, shortcuts) {
    this.#root = root;
    root.classList.add('shortcuts');
    root.hidden = false;
    root.innerHTML = `<summary>${ICON}Shortcuts</summary><ul class="popover"></ul>`;
    root.querySelector('ul').innerHTML = shortcuts.map(({ label, note, caps }) => `
      <li>${label}<span class="caps">${caps.map(cap => `<kbd>${cap}</kbd>`).join('')}</span>${draw(note)}</li>`).join('');

    document.addEventListener('pointerdown', event => {
      if (!root.contains(event.target)) root.open = false;
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') root.open = false;
    });
  }

  render({ connected }) {
    this.#root.classList.toggle('has-piano', connected);
  }
}
