import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';
import { Progress } from '../public/js/core/progress.js';
import { PracticeSession } from '../public/js/core/session.js';

const song = {
  id: 'test', title: 'Test song', bpm: 60,
  steps: [
    { title: 'Patterns', phrases: [[[60, 1], [62, 1]], [[64, 1], [65, 1]]] },
    { title: 'Sections', hand: 'right hand', phrases: [[[60, 1, [[0, 1, [48, 52]], [.5, .5, [55]]]], [62, 1]]] },
    { title: 'Whole song', fromMemory: true, phrases: [[[60, 1]], [[62, 1], [64, 1]]] },
  ],
};

function memoryStorage() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}

let played;
let storage;
let instrument;
let progress;
let session;

beforeEach(() => {
  mock.timers.reset();
  mock.timers.enable({ apis: ['setTimeout'] });
  played = [];
  storage = memoryStorage();
  instrument = { play: note => played.push(note) > 0, stop() {} };
  progress = new Progress(() => storage);
  open();
});

// Starts a practice with the progress made so far.
function open() {
  session = new PracticeSession({ instrument, progress, song });
}

// Runs timers in small steps, because each one schedules the next.
function wait(ms) {
  for (let elapsed = 0; elapsed < ms; elapsed += 10) mock.timers.tick(10);
}

function listen() {
  session.start();
  played.length = 0;
  session.replay();
  wait(20000);
  assert.equal(session.phase, 'answer');
  return [...played];
}

test('plays a phrase, checks it and moves on', () => {
  assert.deepEqual(listen(), [60, 62]);
  session.press(60);
  session.press(62);
  assert.equal(session.phase, 'complete');
  wait(1500);
  assert.deepEqual([session.phase, session.phraseIndex], ['listen', 1]);
});

test('a wrong note starts a pattern again', () => {
  listen();
  session.press(60);
  assert.equal(session.matched, 1);
  session.press(50);
  assert.deepEqual([session.matched, session.misses, session.wrongNote], [0, 1, 50]);
  assert.equal(session.detail, 'You played D3. Start the phrase from the beginning.');
});

test('a wrong note starts a song section again and stops the other hand', () => {
  progress.recordStep(song, 0, 2);
  open();
  assert.equal(session.stepIndex, 1, 'opens the first unfinished step');
  listen();
  played.length = 0;
  session.press(60);
  wait(10);
  assert.deepEqual(played, [48, 52]);
  session.press(50);
  assert.equal(session.matched, 0);
  wait(1000);
  assert.deepEqual(played, [48, 52], 'the rest of the other hand is skipped');
});

test('a wrong note in the whole song starts the current phrase again', () => {
  progress.recordStep(song, 0, 2);
  progress.recordStep(song, 1, 1);
  open();
  session.start();
  session.press(60);
  session.press(62);
  assert.equal(session.matched, 1);
  session.press(50);
  assert.deepEqual([session.phase, session.phraseIndex, session.matched], ['answer', 1, 0]);
});

test('finishing a step opens the next one and is remembered', () => {
  assert.ok(progress.isStepLocked(song, 1));
  listen();
  session.press(60);
  session.press(62);
  wait(1500 + 20000);
  session.press(64);
  session.press(65);
  assert.equal(session.title, 'Step complete');
  wait(2000);
  assert.deepEqual([session.phase, session.stepIndex], ['idle', 1]);
  assert.ok(!new Progress(() => storage).isStepLocked(song, 1));
});

test('playing from memory goes straight to the answer', () => {
  progress.recordStep(song, 0, 2);
  progress.recordStep(song, 1, 1);
  open();
  session.start();
  assert.equal(session.phase, 'answer');
  assert.deepEqual(played, []);
  session.press(60);
  assert.deepEqual([session.phase, session.phraseIndex], ['answer', 1]);
});

test('going back plays the phrase before', () => {
  session.start();
  assert.ok(!session.canGoBack, 'the first phrase has none before it');
  wait(20000);
  session.press(60);
  session.press(62);
  wait(1500 + 20000);
  assert.equal(session.phraseIndex, 1);
  assert.ok(session.canGoBack);
  session.goBack();
  assert.deepEqual([session.phraseIndex, session.phase], [0, 'listen']);
});

test('only the next note of the answer is expected', () => {
  assert.ok(!session.expects(60));
  listen();
  assert.ok(session.expects(60));
  assert.ok(!session.expects(62));
});

test('an output that fails ends the practice with advice', () => {
  instrument.play = () => false;
  session.start();
  assert.equal(session.phase, 'idle');
  assert.match(session.detail, /Check the MIDI output/);
});

test('blocked storage still allows practice', () => {
  const blocked = new Progress(() => { throw new Error('blocked'); });
  blocked.recordStep(song, 0, 1);
  assert.equal(blocked.phrasesDone(song, 0), 1);
});
