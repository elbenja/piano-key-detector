import { LEVELS } from '../core/exercises.js';
import { LOWEST_KEY, noteName } from '../core/notes.js';
import { Progress } from '../core/progress.js';
import { PracticeSession } from '../core/session.js';
import { createBrowserPiano } from '../io/browser-piano.js';
import { HeldNotes } from '../io/held-notes.js';
import { Instrument } from '../io/instrument.js';
import { MidiConnection } from '../io/midi-connection.js';
import { Backdrop } from '../ui/backdrop.js';
import { letterFor, playFromComputerKeys, runFromComputerKeys } from '../ui/computer-keys.js';
import { Menu } from '../ui/menu.js';
import { MidiControls } from '../ui/midi-controls.js';
import { printIn } from '../ui/motion.js';
import { PhraseDots } from '../ui/phrase-dots.js';
import { PianoKeys } from '../ui/piano-keys.js';
import { ShortcutHelp } from '../ui/shortcut-help.js';

const KEY_VELOCITY = 88;
const find = id => document.getElementById(id);
const title = find('title');
const detail = find('detail');
const hints = find('hints');
const start = find('start');
const replay = find('replay');
const end = find('end');
const smallScreen = matchMedia('(max-width: 640px)');

const progress = new Progress();
const held = new HeldNotes();
const browserPiano = createBrowserPiano();
const instrument = new Instrument(browserPiano, react);
const session = new PracticeSession({ instrument, progress, onChange: render });
const backdrop = new Backdrop(find('backdrop'));
let songs = [];
let lastPhase = session.phase;

const piano = new PianoKeys(find('piano'), {
  describe: (note, black, whitesBefore) => ({ label: black ? '' : noteName(note), letter: letterFor(black, whitesBefore) }),
  onPress(note) {
    instrument.play(note, KEY_VELOCITY, 'key');
    session.press(note);
    render();
  },
  onRelease(note) {
    instrument.stop(note);
    render();
  },
});
const dots = new PhraseDots(find('dots'), { onPreview: index => session.previewNote(index) });

const songMenu = new Menu(find('song-menu'), {
  choices: () => [undefined, ...songs].map(song => ({
    title: song?.title ?? 'Free practice',
    note: songStatus(song),
    isCurrent: song === session.song,
    onPick: () => session.selectSong(song),
  })),
});

const stepMenu = new Menu(find('step-menu'), {
  choices: () => (session.song ? songSteps(session.song) : LEVELS.map(({ name }, index) => ({
    title: name,
    isCurrent: index === session.exercise.index,
    isLocked: index > session.exercise.index,
  }))),
  footnote() {
    if (session.song) return '';
    const { current, total, next } = session.position;
    return `${current} of ${total} phrases to unlock ${next ? `“${next}”` : 'a longer phrase'}.`;
  },
});

// Each runs from one of the lowest keys of a real piano, so nobody has to
// reach for the screen, and from the computer keyboard.
const shortcuts = [
  {
    label: 'Play again', note: LOWEST_KEY, code: 'Space', caps: ['Space'],
    run: () => (session.phase === 'idle' ? session.start() : session.replay()),
  },
  { label: 'See notes', note: LOWEST_KEY + 1, code: 'KeyH', shift: true, caps: ['Shift', 'H'], run: showKeys },
  { label: 'Previous melody', note: LOWEST_KEY + 2, code: 'ArrowLeft', caps: ['←'], run: () => session.goBack() },
];
const shortcutHelp = new ShortcutHelp(find('shortcuts'), shortcuts);

const connection = new MidiConnection({
  onMessage(data) {
    const note = held.receive(data);
    if (note !== undefined) {
      react(note, data[2], 'key');
      const shortcut = shortcuts.find(choice => choice.note === note);
      if (shortcut && !session.expects(note)) shortcut.run();
      else session.press(note);
    }
    render();
  },
});
connection.onChange(portsChanged => {
  if (!portsChanged) return;
  piano.releaseAll();
  session.end();
  held.clear();
  instrument.output = connection.output ?? browserPiano;
  render();
});
new MidiControls(find('midi'), connection);

function songStatus(song) {
  if (!song) return `Level ${session.exercise.index + 1}`;
  const open = progress.openStep(song);
  if (open === -1) return 'Done';
  return open || progress.phrasesDone(song, 0) ? `Step ${open + 1} of ${song.steps.length}` : '';
}

function songSteps(song) {
  return song.steps.map((step, index) => {
    const done = progress.phrasesDone(song, index);
    return {
      title: step.title,
      note: progress.isStepFinished(song, index) ? 'Done' : done ? `${done} of ${step.phrases.length}` : '',
      isCurrent: index === session.stepIndex,
      isLocked: progress.isStepLocked(song, index),
      onPick: () => session.selectStep(index),
    };
  });
}

function hintsShown() {
  return hints.getAttribute('aria-pressed') === 'true';
}

function toggleHints() {
  hints.setAttribute('aria-pressed', String(!hintsShown()));
  render();
}

// Keys only show while the phrase plays, so showing them plays it again.
function showKeys() {
  toggleHints();
  if (hintsShown() && session.phase === 'answer') session.replay();
}

// Moves the background for every note. While hints are off, a prompt moves
// the middle, so that the background doesn't give the answer away.
function react(note, velocity, source) {
  const place = piano.locate(source === 'key' || hintsShown() ? note : undefined);
  backdrop.strike(place, velocity / 100);
}

function render() {
  const { phase, song, stepIndex, step, exercise, position } = session;

  const nextTitle = session.title || song?.title || 'Free practice';
  if (title.textContent !== nextTitle) {
    title.textContent = nextTitle;
    printIn(title);
  }
  title.classList.toggle('is-mistake', session.wrongNote !== undefined);
  detail.textContent = session.detail;

  songMenu.render({ label: 'Song', value: song?.title ?? 'Free practice' });
  stepMenu.render({
    label: song ? `Step ${stepIndex + 1}` : `Level ${exercise.index + 1}`,
    value: step?.title ?? exercise.name,
    note: `${position.current} of ${position.total}`,
  });

  piano.setRange(...session.keyRange, smallScreen.matches ? 8 : 11);
  const lit = new Set([...held.notes, ...piano.pressedNotes]);
  if (hintsShown() && session.sounding !== undefined) lit.add(session.sounding);
  piano.render({ lit, wrong: session.wrongNote, inUse: session.notesInUse });
  dots.render(session);
  shortcutHelp.render({ connected: Boolean(connection.input) });

  start.hidden = phase !== 'idle';
  replay.hidden = phase === 'idle';
  replay.disabled = phase === 'listen';
  end.hidden = phase === 'idle';

  if (phase === 'complete' && lastPhase !== 'complete') backdrop.sweep(piano.locate().y);
  lastPhase = phase;
}

hints.addEventListener('click', toggleHints);
start.addEventListener('click', () => session.start());
replay.addEventListener('click', () => session.replay());
end.addEventListener('click', () => session.end());
smallScreen.addEventListener('change', render);
window.addEventListener('pagehide', () => {
  if (session.phase !== 'idle') session.end();
});
playFromComputerKeys(piano);
runFromComputerKeys(shortcuts);
render();

songs = await fetch('/songs.json').then(response => response.json());
