import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const folder = "midi-songs";
const barsPerPhrase = 2;
const smallWords = ["a", "and", "in", "of", "the", "to"];

// Returns the notes of the first track that has any, with times in beats.
function readMelody(file) {
  const ticksPerBeat = file.readUInt16BE(12);
  let bpm = 120;
  let beatsPerBar = 4;
  let melody;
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
    if (notes.length) melody ??= notes;
  }
  return { bpm, beatsPerBar, melody };
}

function makePhrases(notes, beatsPerPhrase) {
  const tune = [];
  for (const note of notes.sort((a, b) => a.start - b.start || b.pitch - a.pitch)) {
    // In a chord, keep only the top note.
    if (note.start !== tune.at(-1)?.start) tune.push(note);
  }

  // Grace notes are too quick to echo.
  const melody = tune.filter((note, index) => !tune[index + 1] || tune[index + 1].start - note.start >= 1 / 8);
  const phrases = [];
  melody.forEach((note, index) => {
    const phrase = Math.floor(note.start / beatsPerPhrase + .001);
    const next = melody[index + 1];
    const lastInPhrase = !next || Math.floor(next.start / beatsPerPhrase + .001) !== phrase;
    const beats = (lastInPhrase ? note.end : next.start) - note.start;
    (phrases[phrase] ??= []).push([note.pitch, Math.round(beats * 1000) / 1000]);
  });
  return phrases.filter(Boolean);
}

const songs = [];
const files = readdirSync(folder).filter(name => /\.midi?$/i.test(name));
for (const name of files.sort((a, b) => a.localeCompare(b, "en", { numeric: true }))) {
  const { bpm, beatsPerBar, melody } = readMelody(readFileSync(`${folder}/${name}`));
  const overlapping = melody.filter((note, index) => index && note.start < melody[index - 1].end - 1 / 8);
  if (overlapping.length > melody.length / 10) {
    console.log(`Skipped ${name}: it has chords or two hands. Add a version with only the melody.`);
    continue;
  }
  const id = name.replace(/\.midi?$/i, "").replace(/^\d+-/, "").toLowerCase();
  const title = id.split("-").map((word, index) =>
    index && smallWords.includes(word) ? word : word[0].toUpperCase() + word.slice(1)).join(" ");
  songs.push({ id, title, bpm: Math.round(bpm), phrases: makePhrases(melody, beatsPerBar * barsPerPhrase) });
}

writeFileSync("public/songs.json", JSON.stringify(songs));
console.log(`Added ${songs.length} songs: ${songs.map(song => song.title).join(", ")}.`);
