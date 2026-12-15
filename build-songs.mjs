import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const folder = "midi-songs";
const maxPhrasesPerStep = 4;
const smallWords = ["a", "and", "in", "of", "the", "to"];

// Returns the notes of each track that has any, with times in beats.
function readTracks(file) {
  const ticksPerBeat = file.readUInt16BE(12);
  let bpm = 120;
  let beatsPerBar = 4;
  const tracks = [];
  let position = 14;

  function readLength() {
    let value = 0;
    let byte;
    do {
      byte = file[position++];
      value = value * 128 + (byte & 127);
    } while (byte & 128);
    return value;
  }

  let tempoFound = false;
  while (position < file.length) {
    const end = position + 8 + file.readUInt32BE(position + 4);
    position += 8;
    const notes = [];
    const open = new Map();
    let ticks = 0;
    let status;
    while (position < end) {
      ticks += readLength();
      if (file[position] & 128) status = file[position++];
      if (status >= 0xf0) {
        const type = status === 0xff ? file[position++] : undefined;
        const length = readLength();
        if (type === 0x51 && !tempoFound) {
          bpm = 60_000_000 / file.readUIntBE(position, 3);
          tempoFound = true;
        } else if (type === 0x58 && ticks === 0) {
          beatsPerBar = file[position] * 4 / 2 ** file[position + 1];
        }
        position += length;
        continue;
      }
      const command = status >> 4;
      const pitch = file[position];
      const velocity = file[position + 1];
      position += command === 0xc || command === 0xd ? 1 : 2;
      if (command !== 8 && command !== 9) continue;
      if (open.has(pitch)) open.get(pitch).end = ticks / ticksPerBeat;
      open.delete(pitch);
      if (command === 9 && velocity > 0) {
        const note = { pitch, start: ticks / ticksPerBeat };
        open.set(pitch, note);
        notes.push(note);
      }
    }
    if (notes.length) tracks.push(notes);
  }
  return { bpm, beatsPerBar, tracks };
}

// Groups notes that start together, and drops grace notes, which are too quick to echo.
function readChords(notes) {
  const chords = [];
  for (const { start, end, pitch } of notes.sort((a, b) => a.start - b.start || a.pitch - b.pitch)) {
    if (chords.at(-1)?.start === start) chords.at(-1).pitches.push(pitch);
    else chords.push({ start, end, pitches: [pitch] });
  }
  return chords.filter((chord, index) => !chords[index + 1] || chords[index + 1].start - chord.start >= 1 / 8);
}

// Cuts a hand into blocks of the fewest bars that hold enough notes on average.
function cutBlocks(chords, beatsPerBar, sizes, averageNotes) {
  for (const bars of sizes) {
    const length = bars * beatsPerBar;
    const blocks = Map.groupBy(chords, chord => Math.floor(chord.start / length + .001));
    if (chords.length / blocks.size >= averageNotes || bars === sizes.at(-1)) {
      return { bars, blocks: [...blocks].map(([index, notes]) => ({ start: index * length, notes })) };
    }
  }
}

// The same figure in another octave counts as the same.
function figure(notes, start) {
  return notes.map(note => `${(note.start - start).toFixed(2)}:${note.pitch % 12}`).join();
}

// Reduces a block that only repeats itself to the part it repeats.
function shortest(block, length) {
  const middle = block.start + length / 2;
  const first = block.notes.filter(note => note.start < middle - .001);
  const second = block.notes.slice(first.length);
  if (first.length < 3 || figure(first, block.start) !== figure(second, middle)) return block;
  return shortest({ start: block.start, notes: first }, length / 2);
}

// Picks the blocks that return most often, in the order they appear.
function pickBlocks(blocks) {
  const distinct = new Map();
  for (const block of blocks) {
    if (new Set(block.notes.map(note => note.pitch)).size < 3) continue;
    const key = figure(block.notes, block.start);
    if (!distinct.has(key)) distinct.set(key, { ...block, count: 0 });
    distinct.get(key).count++;
  }
  return [...distinct.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, maxPhrasesPerStep)
    .sort((a, b) => a.start - b.start);
}

const round = value => Math.round(value * 100) / 100;

// Each note is [pitch, beats, what the other hand plays meanwhile], and
// the other hand's chords are [beats after the note, length in beats, pitches].
function writePhrase(notes, other = [], next) {
  return notes.map((note, index) => {
    const end = (notes[index + 1] ?? next)?.start ?? note.end;
    const chords = other.filter(({ start }) => start > note.start - .05 && start < end - .05)
      .map(chord => [round(Math.max(0, chord.start - note.start)), round(chord.end - chord.start), chord.pitches]);
    return chords.length ? [note.pitch, round(end - note.start), chords] : [note.pitch, round(end - note.start)];
  });
}

function makeSteps([right, left], beatsPerBar) {
  const hands = [{ name: "right hand", chords: readChords(right), highest: true }];
  if (left) hands.push({ name: "left hand", chords: readChords(left) });
  const stages = [[], [], []];
  hands.forEach((hand, index) => {
    // One note at a time: the top of the right hand, the bottom of the left.
    const line = hand.chords.map(chord => ({ ...chord, pitch: chord.pitches.at(hand.highest ? -1 : 0) }));
    const other = hands[1 - index]?.chords;
    const suffix = left ? `, ${hand.name}` : "";
    const patterns = cutBlocks(line, beatsPerBar, [1, 2, 4], 4);
    const sections = cutBlocks(line, beatsPerBar, [2, 4, 8].filter(bars => bars > patterns.bars), 8);
    const whole = cutBlocks(line, beatsPerBar, [Math.max(2, patterns.bars)], 1);
    stages[0].push({
      title: `Patterns${suffix}`,
      phrases: pickBlocks(patterns.blocks.map(block => shortest(block, patterns.bars * beatsPerBar))).map(({ notes }) => writePhrase(notes)),
    });
    stages[1].push({
      title: `Sections${suffix}`,
      hand: left && hand.name,
      keepPlace: true,
      phrases: pickBlocks(sections.blocks).map(({ notes }) => writePhrase(notes, other)),
    });
    stages[2].push({
      title: `Whole song${suffix}`,
      hand: left && hand.name,
      keepPlace: true,
      fromMemory: true,
      phrases: whole.blocks.map(({ notes }, block) => writePhrase(notes, other, whole.blocks[block + 1]?.notes[0])),
    });
  });
  return stages.flat().filter(step => step.phrases.length);
}

const songs = [];
const files = readdirSync(folder).filter(name => /\.midi?$/i.test(name));
for (const name of files.sort((a, b) => a.localeCompare(b, "en", { numeric: true }))) {
  const { bpm, beatsPerBar, tracks } = readTracks(readFileSync(`${folder}/${name}`));
  const [melody] = tracks;
  const overlapping = melody.filter((note, index) => index && note.start < melody[index - 1].end - 1 / 8);
  if (overlapping.length > melody.length / 10) {
    console.log(`Skipped ${name}: its first track has chords. Put the melody in the first track and the left hand in the second.`);
    continue;
  }
  const id = name.replace(/\.midi?$/i, "").replace(/^\d+-/, "").toLowerCase();
  const title = id.split("-").map((word, index) =>
    index && smallWords.includes(word) ? word : word[0].toUpperCase() + word.slice(1)).join(" ");
  songs.push({ id, title, bpm: Math.round(bpm), steps: makeSteps(tracks, beatsPerBar) });
}

writeFileSync("public/songs.json", JSON.stringify(songs));
console.log(`Added ${songs.length} songs: ${songs.map(song => song.title).join(", ")}.`);
