import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';
import { Progress } from '../public/js/core/progress.js';
import { PracticeSession } from '../public/js/core/session.js';

const song = {
  id: 'test', title: 'Test song', bpm: 60,
  steps: [
    { title: 'Patterns', phrases: [[[60, 1], [62, 1]], [[64, 1], [65, 1]]] },
    { title: 'Sections', hand: 'right hand', keepPlace: true, phrases: [[[60, 1, [[0, 1, [48, 52]]]], [62, 1]]] },
    { title: 'Whole song', keepPlace: true, fromMemory: true, phrases: [[[60, 1]], [[62, 1]]] },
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
  session = new PracticeSession({ instrument, progress });
});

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

test('free practice plays a phrase, checks it and moves on', () => {
  const phrase = listen();
  assert.equal(phrase.length, 3);
  for (const note of phrase) session.press(note);
  assert.equal(session.phase, 'complete');
  assert.equal(progress.completedPhrases, 1);
  wait(1500);
  assert.equal(session.phase, 'listen');
});

test('a wrong note starts a free phrase again', () => {
  const [first] = listen();
  session.press(first);
  assert.equal(session.matched, 1);
  session.press(50);
  assert.deepEqual([session.matched, session.misses, session.wrongNote], [0, 1, 50]);
  assert.equal(session.detail, 'You played D3. Start the phrase from the beginning.');
});

test('a song section keeps its place after a wrong note and plays the other hand', () => {
  progress.recordStep(song, 0, 2);
  session.selectSong(song);
  assert.equal(session.stepIndex, 1, 'opens the first unfinished step');
  listen();
  played.length = 0;
  session.press(60);
  wait(10);
  assert.deepEqual(played, [48, 52]);
  session.press(50);
  assert.equal(session.matched, 1);
});

test('finishing a step opens the next one and is remembered', () => {
  session.selectSong(song);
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
  session.selectSong(song);
  session.start();
  assert.equal(session.phase, 'answer');
  assert.deepEqual(played, []);
  session.press(60);
  assert.deepEqual([session.phase, session.phraseIndex], ['answer', 1]);
});

test('going back plays the phrase before', () => {
  session.selectSong(song);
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

test('going back in free practice plays the same phrase again', () => {
  const first = listen();
  for (const note of first) session.press(note);
  wait(1500 + 20000);
  played.length = 0;
  session.goBack();
  wait(20000);
  assert.deepEqual(played, first);
  assert.ok(!session.canGoBack);
});

test('only the next note of the answer is expected', () => {
  assert.ok(!session.expects(60));
  session.selectSong(song);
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
  blocked.addPhrase();
  assert.equal(blocked.completedPhrases, 1);
});
