import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HeldNotes } from '../public/js/io/held-notes.js';
import { choosePorts } from '../public/js/io/midi-connection.js';

const port = (id, name) => ({ id, name });

test('prefers the Casio and pairs its output', () => {
  const inputs = [port('a', 'Pad In'), port('b', 'CASIO USB-MIDI In')];
  const outputs = [port('c', 'Pad Out'), port('d', 'CASIO USB-MIDI Out')];
  const { input, output } = choosePorts({ inputs, outputs });
  assert.deepEqual([input.id, output.id], ['b', 'd']);
});

test('the output follows a chosen input until one is chosen too', () => {
  const inputs = [port('a', 'Pad In'), port('b', 'CASIO USB-MIDI In')];
  const outputs = [port('c', 'Pad Out'), port('d', 'CASIO USB-MIDI Out')];
  assert.equal(choosePorts({ inputs, outputs, inputId: 'a' }).output.id, 'c');
  assert.equal(choosePorts({ inputs, outputs, inputId: 'a', outputId: 'd' }).output.id, 'd');
});

test('connects an input and output whose names differ', () => {
  const { input, output } = choosePorts({ inputs: [port('a', 'Session 1')], outputs: [port('b', 'Network')] });
  assert.deepEqual([input.id, output.id], ['a', 'b']);
  assert.deepEqual(choosePorts({ inputs: [], outputs: [] }), { input: undefined, output: undefined });
});

test('follows held notes on each channel', () => {
  const held = new HeldNotes();
  assert.equal(held.receive([0x90, 60, 80]), 60);
  assert.equal(held.receive([0x90, 60, 80]), undefined, 'a held note is not struck again');
  held.receive([0x91, 60, 80]);
  held.receive([0x80, 60, 0]);
  assert.deepEqual([...held.notes], [60], 'channel 2 still holds it');
  held.receive([0x91, 60, 0]);
  assert.equal(held.notes.size, 0, 'zero velocity releases');
});

test('all-notes-off clears only its channel', () => {
  const held = new HeldNotes();
  held.receive([0x90, 60, 80]);
  held.receive([0x91, 64, 80]);
  held.receive([0xb0, 123, 0]);
  assert.deepEqual([...held.notes], [64]);
});
