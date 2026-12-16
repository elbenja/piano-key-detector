import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS, SCALE, exerciseFor, makePhrase } from '../public/js/core/exercises.js';

test('a new level opens every three phrases', () => {
  assert.equal(exerciseFor(0).index, 0);
  assert.equal(exerciseFor(2).index, 0);
  assert.equal(exerciseFor(3).index, 1);
});

test('after the last level, phrases keep getting longer', () => {
  const last = LEVELS.length - 1;
  assert.deepEqual([exerciseFor(12).index, exerciseFor(12).length], [last, 4]);
  assert.deepEqual([exerciseFor(18).index, exerciseFor(18).length], [last, 6]);
});

test('phrases keep to the length, range and leaps of their level', () => {
  for (const completed of [0, 3, 6, 9, 12, 18]) {
    const exercise = exerciseFor(completed);
    for (let round = 0; round < 200; round++) {
      const positions = makePhrase(exercise).map(note => SCALE.indexOf(note));
      const leaps = positions.slice(1).map((position, index) => Math.abs(position - positions[index]));
      assert.equal(positions.length, exercise.length);
      assert.ok(positions.every(position => position >= 0 && position < exercise.range));
      assert.ok(leaps.every(leap => leap >= 1 && leap <= exercise.maxLeap));
      assert.ok(leaps.some(leap => leap >= exercise.minLeap));
    }
  }
});
