// Plays the on-screen piano from the computer keyboard. The middle row plays
// the white keys and the row above plays the black ones, wherever the piano starts.
const WHITE_CODES = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote'];
const BLACK_CODES = [undefined, 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft'];
const SYMBOLS = { Semicolon: ';', Quote: '\'', BracketLeft: '[' };

export function letterFor(black, whitesBefore) {
  const code = (black ? BLACK_CODES : WHITE_CODES)[whitesBefore];
  return code ? SYMBOLS[code] ?? code.at(-1) : '';
}

export function playFromComputerKeys(piano) {
  document.addEventListener('keydown', event => {
    if (event.repeat || event.shiftKey || event.metaKey || event.ctrlKey || event.altKey || event.target.closest?.('select, input')) return;
    const white = WHITE_CODES.indexOf(event.code);
    const black = BLACK_CODES.indexOf(event.code);
    const note = white >= 0 ? piano.noteAt(white, false) : black > 0 ? piano.noteAt(black, true) : undefined;
    if (note !== undefined) piano.press(event.code, note);
  });
  document.addEventListener('keyup', event => piano.release(event.code));
}

// Runs shortcuts: [{ code, shift, run }].
export function runFromComputerKeys(shortcuts) {
  let movedByKeys = false; // Whether the keyboard, not the pointer, last moved the focus.
  document.addEventListener('pointerdown', () => { movedByKeys = false; });
  document.addEventListener('keydown', event => {
    if (['Tab', 'ArrowUp', 'ArrowDown'].includes(event.key)) movedByKeys = true;
    // The focused piano key or picker comes first.
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.target.closest?.('select, input')) return;
    // Space presses a button that was reached with Tab, but not one that was only clicked.
    if (event.code === 'Space' && movedByKeys && event.target.closest?.('button, summary')) return;
    const shortcut = shortcuts.find(({ code, shift = false }) => code === event.code && shift === event.shiftKey);
    if (!shortcut) return;
    event.preventDefault();
    if (!movedByKeys) event.target.blur?.(); // Or the clicked button gets a focus ring.
    if (!event.repeat) shortcut.run();
  });
}
