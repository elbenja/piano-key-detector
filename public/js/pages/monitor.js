import { HIGHEST_KEY, LOWEST_KEY, MIDDLE_C, flatName, sharpName } from '../core/notes.js';
import { createBrowserPiano } from '../io/browser-piano.js';
import { HeldNotes } from '../io/held-notes.js';
import { Instrument } from '../io/instrument.js';
import { MidiConnection } from '../io/midi-connection.js';
import { Backdrop } from '../ui/backdrop.js';
import { MidiControls } from '../ui/midi-controls.js';
import { PianoKeys } from '../ui/piano-keys.js';
import { Staff } from '../ui/staff.js';

const KEY_VELOCITY = 88;
const find = id => document.getElementById(id);
const notes = find('notes');
const chart = find('chart');

const held = new HeldNotes();
const browserPiano = createBrowserPiano();
const backdrop = new Backdrop(find('backdrop'));
const staff = new Staff(find('staff'));
const instrument = new Instrument(browserPiano, react);

const piano = new PianoKeys(find('piano'), {
  describe: (note, black) => ({
    name: black ? `${sharpName(note)} / ${flatName(note)}` : note === MIDDLE_C ? 'C4, middle C' : sharpName(note),
    label: note % 12 === 0 || note === LOWEST_KEY ? sharpName(note) : '',
  }),
  onPress(note) {
    instrument.play(note, KEY_VELOCITY);
    render();
  },
  onRelease(note) {
    instrument.stop(note);
    render();
  },
});

const connection = new MidiConnection({
  onMessage(data) {
    const note = held.receive(data);
    if (note !== undefined) {
      reveal(note);
      react(note, data[2]);
    }
    render();
  },
});
connection.onChange(portsChanged => {
  if (!portsChanged) return;
  piano.releaseAll();
  held.clear();
  instrument.output = connection.output ?? browserPiano;
  render();
});
new MidiControls(find('midi'), connection);

function react(note, velocity) {
  backdrop.strike(piano.locate(note), velocity / 100);
}

// Scrolls a narrow screen to a note played outside the visible part.
function reveal(note, always = false) {
  if (chart.scrollWidth <= chart.clientWidth) return;
  const { left, width } = chart.getBoundingClientRect();
  const x = piano.locate(note).x - left;
  if (always || x < 14 || x > width - 14) chart.scrollLeft += x - width / 2;
}

function render() {
  const lit = new Set([...held.notes, ...piano.pressedNotes]);
  const sounding = [...lit].filter(note => note >= LOWEST_KEY && note <= HIGHEST_KEY).sort((a, b) => a - b);
  piano.render({ lit });
  staff.render(sounding);
  notes.textContent = sounding.length ? sounding.map(sharpName).join(' ') : 'Play a note';
}

piano.setRange(LOWEST_KEY, HIGHEST_KEY);
reveal(MIDDLE_C, true);
render();
