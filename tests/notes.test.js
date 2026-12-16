import assert from 'node:assert/strict';
import { test } from 'node:test';
import { flatName, keyboardLayout, noteName, sharpName } from '../public/js/core/notes.js';

test('names notes with their octave', () => {
  assert.equal(noteName(60), 'C4');
  assert.equal(noteName(21), 'A0');
  assert.equal(sharpName(63), 'D♯4');
  assert.equal(flatName(63), 'E♭4');
});

test('a full piano has 88 keys, 52 of them white', () => {
  const { keys, whites } = keyboardLayout(21, 108);
  assert.equal(keys.length, 88);
  assert.equal(whites, 52);
});

test('a keyboard starts and ends on white keys', () => {
  const { keys } = keyboardLayout(61, 66);
  assert.equal(keys[0].note, 60);
  assert.equal(keys.at(-1).note, 67);
});

test('a short range grows to the minimum width', () => {
  const { keys, whites } = keyboardLayout(60, 64, 11);
  assert.equal(whites, 11);
  assert.equal(keys.at(-1).note, 77);
});
