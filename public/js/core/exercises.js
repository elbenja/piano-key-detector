// Free practice: short random melodies that get harder as phrases are completed.
export const SCALE = [60, 62, 64, 65, 67, 69, 71, 72];
export const PHRASES_PER_LEVEL = 3;
export const LEVELS = [
  { name: 'Stepwise melodies', range: 5, length: 3, minLeap: 1, maxLeap: 1 },
  { name: 'Small skips', range: 5, length: 3, minLeap: 2, maxLeap: 2 },
  { name: 'Longer phrases', range: 5, length: 4, minLeap: 2, maxLeap: 2 },
  { name: 'Full octave', range: 8, length: 4, minLeap: 2, maxLeap: 2 },
  { name: 'Wider leaps', range: 8, length: 4, minLeap: 3, maxLeap: 4 },
];

// After the last level, phrases keep getting longer.
export function exerciseFor(completedPhrases) {
  const stage = Math.floor(completedPhrases / PHRASES_PER_LEVEL);
  const index = Math.min(stage, LEVELS.length - 1);
  const level = LEVELS[index];
  return { ...level, index, length: level.length + stage - index };
}

export function makePhrase(exercise, random = Math.random) {
  const notes = SCALE.slice(0, exercise.range);
  const pick = choices => choices[Math.floor(random() * choices.length)];

  function neighbor(note, minimum) {
    const start = notes.indexOf(note);
    return pick(notes.filter((_, index) => {
      const distance = Math.abs(index - start);
      return distance >= minimum && distance <= exercise.maxLeap;
    }));
  }

  // Include the current range and leap in every phrase, at a varying position.
  const anchor = pick(exercise.range === 8 ? notes.slice(5) : notes);
  const melody = [anchor, neighbor(anchor, exercise.minLeap)];
  const before = Math.floor(random() * (exercise.length - 1));
  for (let index = 0; index < before; index++) melody.unshift(neighbor(melody[0], 1));
  while (melody.length < exercise.length) melody.push(neighbor(melody.at(-1), 1));
  return melody;
}
