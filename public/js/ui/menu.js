import { dropIn } from './motion.js';

const LOCK = `
  <svg width="16" height="16" viewBox="0 0 24 24" role="img" aria-label="Locked">
    <rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>
  </svg>`;

// A button that opens a list of choices.
//
// `choices()` runs each time the menu opens and returns
// [{ title, note, isCurrent, isLocked, onPick }]. `footnote()` may add a line below.
export class Menu {
  #root;
  #button;
  #fields = {};
  #list;
  #choices;
  #footnote;

  constructor(root, { choices, footnote = () => '' }) {
    this.#root = root;
    this.#choices = choices;
    this.#footnote = footnote;
    root.classList.add('menu');
    root.innerHTML = `
      <button class="menu-button" type="button" aria-expanded="false">
        <span class="menu-label"></span><span class="menu-value"></span><span class="menu-note"></span>
        <svg width="10" height="6" viewBox="0 0 10 6" aria-hidden="true"><path d="m1 1 4 4 4-4"/></svg>
      </button>
      <div class="menu-list" hidden></div>`;
    this.#button = root.querySelector('.menu-button');
    this.#list = root.querySelector('.menu-list');
    for (const name of ['label', 'value', 'note']) this.#fields[name] = root.querySelector(`.menu-${name}`);

    this.#button.addEventListener('click', () => (this.#list.hidden ? this.#open() : this.close()));
    root.addEventListener('keydown', event => this.#onKeyDown(event));
    root.addEventListener('focusout', event => {
      if (event.relatedTarget && !root.contains(event.relatedTarget)) this.close();
    });
    document.addEventListener('pointerdown', event => {
      if (!root.contains(event.target)) this.close();
    });
  }

  render({ label, value, note = '' }) {
    this.#fields.label.textContent = label;
    this.#fields.value.textContent = value;
    this.#fields.note.textContent = note;
  }

  close() {
    this.#list.hidden = true;
    this.#button.setAttribute('aria-expanded', 'false');
  }

  #open() {
    const items = document.createElement('ol');
    items.append(...this.#choices().map(choice => this.#createItem(choice)));
    this.#list.replaceChildren(items);
    const footnote = this.#footnote();
    if (footnote) {
      const line = document.createElement('p');
      line.textContent = footnote;
      this.#list.append(line);
    }
    this.#list.hidden = false;
    this.#button.setAttribute('aria-expanded', 'true');
    this.#list.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
    dropIn(this.#list);
  }

  #createItem({ title, note = '', isCurrent, isLocked, onPick }) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    const status = document.createElement('span');
    button.type = 'button';
    button.disabled = Boolean(isLocked);
    if (isCurrent) button.setAttribute('aria-current', 'true');
    if (isLocked) status.innerHTML = LOCK;
    else status.textContent = note;
    button.append(title, status);
    button.addEventListener('click', () => {
      this.close();
      this.#button.focus();
      onPick?.();
    });
    item.append(button);
    return item;
  }

  #onKeyDown(event) {
    if (this.#list.hidden) return;
    if (event.key === 'Escape') {
      this.close();
      this.#button.focus();
      return;
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const buttons = [...this.#list.querySelectorAll('button:enabled')];
    const index = buttons.indexOf(document.activeElement);
    buttons.at(index < 0 ? (step > 0 ? 0 : -1) : (index + step) % buttons.length)?.focus();
  }
}
