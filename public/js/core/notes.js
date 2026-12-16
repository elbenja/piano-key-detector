// Notes are MIDI numbers: 60 is C4, middle C.
const SHARPS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const FLATS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const COMMON = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

export const MIDDLE_C = 60;
export const LOWEST_KEY = 21; // A0
export const HIGHEST_KEY = 108; // C8

const withOctave = (names, note) => names[note % 12] + (Math.floor(note / 12) - 1);

export const noteName = note => withOctave(COMMON, note);
export const sharpName = note => withOctave(SHARPS, note);
export const flatName = note => withOctave(FLATS, note);
export const isBlackKey = note => [1, 3, 6, 8, 10].includes(note % 12);

// Lists the keys that cover a range. It starts and ends on white keys, and
// grows upward until it has the minimum number of them.
// `whitesBefore` is the number of white keys to the left of each key.
export function keyboardLayout(low, high, minimumWhites = 0) {
  if (isBlackKey(low)) low--;
  if (isBlackKey(high)) high++;
  const keys = [];
  let whites = 0;
  for (let note = low; note <= high || whites < minimumWhites; note++) {
    const black = isBlackKey(note);
    keys.push({ note, black, whitesBefore: whites });
    if (!black) whites++;
  }
  return { keys, whites };
}
