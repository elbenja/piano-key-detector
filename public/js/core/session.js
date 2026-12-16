import { PHRASES_PER_LEVEL, LEVELS, SCALE, exerciseFor, makePhrase } from './exercises.js';
import { LOWEST_KEY, noteName } from './notes.js';

const FREE_PRACTICE_NOTE_MS = 460;
const LONGEST_NOTE_MS = 2500;
const LONGEST_GAP_MS = 145;
const NEXT_PHRASE_MS = 1500;
const NEXT_STEP_MS = 2000;
const DOUBLE_PRESS_MS = 500;
const PROMPT_VELOCITY = 76;
const OTHER_HAND_VELOCITY = 50;

const INTRODUCTION = 'Hear a melody, then play it back one note at a time.';

// Runs one practice: plays a phrase, checks the answer and moves on.
// It knows nothing about the page. Read its fields to draw it, and redraw on every `onChange`.
//
// `phase` is 'idle', 'listen', 'answer' or 'complete'.
export class PracticeSession {
  phase = 'idle';
  title = '';
  detail = INTRODUCTION;
  song = undefined; // Unset during free practice.
  stepIndex = 0;
  phraseIndex = 0;
  matched = 0;
  misses = 0;
  showing = -1; // The phrase position that is sounding, or -1.
  sounding = undefined; // The note at that position.
  wrongNote = undefined;

  #instrument;
  #progress;
  #onChange;
  #random;
  #phrase = [];
  #noteTimes = [];
  #otherHand = []; // What the app plays along with each note.
  #otherTimers = [];
  #otherNotes = new Map();
  #timer;
  #exercise; // The exercise the current free-practice phrase came from.
  #history = [];
  #historyIndex = -1;
  #runProgress = 0;
  #lastShortcut;

  constructor({ instrument, progress, onChange = () => {}, random = Math.random }) {
    this.#instrument = instrument;
    this.#progress = progress;
    this.#onChange = onChange;
    this.#random = random;
  }

  get step() {
    return this.song?.steps[this.stepIndex];
  }

  get exercise() {
    return this.#exercise ?? this.#nextExercise();
  }

  get noteCount() {
    return (this.#phrase.length ? this.#phrase : this.step?.phrases[this.phraseIndex])?.length ?? this.#nextExercise().length;
  }

  // The notes the keyboard has to show.
  get keyRange() {
    const notes = this.step?.phrases.flat().map(([note]) => note) ?? SCALE;
    return [Math.min(...notes), Math.max(...notes)];
  }

  // The notes that free practice uses at this level. Songs use any key.
  get notesInUse() {
    return this.song ? undefined : new Set(SCALE.slice(0, this.exercise.range));
  }

  // How far along the current level or step is.
  get position() {
    if (this.song) return { current: this.phraseIndex + 1, total: this.step.phrases.length };
    const exercise = this.exercise;
    const upcoming = this.#nextExercise();
    const advanced = upcoming.index > exercise.index || upcoming.length > exercise.length;
    return {
      current: advanced ? PHRASES_PER_LEVEL : this.#progress.completedPhrases % PHRASES_PER_LEVEL,
      total: PHRASES_PER_LEVEL,
      next: LEVELS[exercise.index + 1]?.name,
    };
  }

  selectSong(song) {
    if (song === this.song) return;
    this.song = song;
    this.selectStep(song ? Math.max(0, this.#progress.openStep(song)) : 0);
  }

  selectStep(index, title, detail) {
    this.#stopPlayback();
    this.stepIndex = index;
    this.end(title, detail);
  }

  start() {
    if (this.song) {
      if (this.phase === 'idle') this.#runProgress = this.phraseIndex;
      else this.phraseIndex++;
    } else {
      this.#historyIndex++;
      if (this.#historyIndex === this.#history.length) this.#history.push(this.#newPhrase());
    }
    this.#playSelectedPhrase(!this.step?.fromMemory);
  }

  replay() {
    this.#stopPlayback();
    this.matched = 0;
    this.wrongNote = undefined;
    this.#setPhase('listen', 'Listen', 'The piano is playing the phrase.');
    this.#playFrom(0);
  }

  end(title = '', detail = INTRODUCTION) {
    this.#stopPlayback();
    this.#phrase = [];
    this.#exercise = undefined;
    this.#history = [];
    this.#historyIndex = -1;
    this.#lastShortcut = undefined;
    // A finished step starts again.
    if (this.song) {
      this.phraseIndex = this.#progress.isStepFinished(this.song, this.stepIndex)
        ? 0 : this.#progress.phrasesDone(this.song, this.stepIndex);
    }
    this.matched = 0;
    this.wrongNote = undefined;
    this.#setPhase('idle', title, detail);
  }

  // Plays one note of the phrase as a reminder.
  previewNote(index) {
    if (this.phase !== 'answer') return;
    this.#stopPlayback();
    this.wrongNote = undefined;
    this.#playNote(index);
  }

  // Takes a note the player struck. On a real piano, a double press on the
  // lowest key goes back a phrase.
  press(note, { fromPiano = false } = {}) {
    const isAnswer = this.phase === 'answer' && this.#phrase[this.matched] === note;
    if (fromPiano && note === LOWEST_KEY && !isAnswer) {
      this.#pressShortcut();
      return;
    }
    this.#lastShortcut = undefined;
    if (this.phase === 'answer') this.#checkAnswer(note);
  }

  #nextExercise() {
    return exerciseFor(this.#progress.completedPhrases);
  }

  #newPhrase() {
    const exercise = this.#nextExercise();
    let notes;
    do {
      notes = makePhrase(exercise, this.#random);
    } while (notes.join() === this.#phrase.join());
    return { notes, exercise, counted: false };
  }

  #playSelectedPhrase(listen = true) {
    if (this.song) {
      const beat = 60000 / this.song.bpm;
      const notes = this.step.phrases[this.phraseIndex];
      this.#phrase = notes.map(([note]) => note);
      this.#noteTimes = notes.map(([, beats]) => beats * beat);
      this.#otherHand = notes.map(([, , chords]) => chords);
    } else {
      const entry = this.#history[this.#historyIndex];
      this.#phrase = entry.notes;
      this.#exercise = entry.exercise;
      this.#noteTimes = entry.notes.map(() => FREE_PRACTICE_NOTE_MS);
      this.#otherHand = [];
    }
    if (listen) this.replay();
    else this.#askForAnswer();
  }

  #playFrom(index) {
    this.#playNote(index, () => {
      const last = index + 1 === this.#phrase.length;
      this.#timer = setTimeout(() => {
        if (last) {
          this.#stopPlayback();
          this.#askForAnswer();
        } else {
          this.#playFrom(index + 1);
        }
      }, last ? LONGEST_GAP_MS : this.#noteTimes[index] - this.#holdTime(index));
    });
  }

  #playNote(index, onEnd) {
    const note = this.#phrase[index];
    if (!this.#instrument.play(note, PROMPT_VELOCITY, 'prompt')) {
      this.end('', 'Couldn’t play the phrase. Check the MIDI output and try again.');
      return;
    }
    this.sounding = note;
    this.showing = index;
    this.#onChange();
    if (onEnd) this.#playOtherHand(index);
    this.#timer = setTimeout(() => {
      this.#finishNote();
      this.#onChange();
      onEnd?.();
    }, this.#holdTime(index));
  }

  // Each note stops a little early, which keeps repeated notes apart.
  #holdTime(index) {
    const time = this.#noteTimes[index];
    return Math.min(time - Math.min(LONGEST_GAP_MS, time * .32), LONGEST_NOTE_MS);
  }

  // Plays the other hand from this note until the next one. Playing on skips the rest.
  #playOtherHand(index) {
    this.#otherTimers.forEach(clearTimeout);
    const beat = 60000 / this.song?.bpm;
    this.#otherTimers = (this.#otherHand[index] ?? []).map(([delay, beats, notes]) => setTimeout(() => {
      for (const note of notes) {
        this.#releaseOther(note);
        this.#instrument.play(note, OTHER_HAND_VELOCITY, 'prompt');
        this.#otherNotes.set(note, setTimeout(() => this.#releaseOther(note), beats * beat * .95));
      }
    }, delay * beat));
  }

  #releaseOther(note) {
    if (!this.#otherNotes.has(note)) return;
    clearTimeout(this.#otherNotes.get(note));
    this.#otherNotes.delete(note);
    this.#instrument.stop(note);
  }

  #finishNote() {
    clearTimeout(this.#timer);
    this.showing = -1;
    if (this.sounding === undefined) return;
    this.#instrument.stop(this.sounding);
    this.sounding = undefined;
  }

  #stopPlayback() {
    this.#finishNote();
    this.#otherTimers.forEach(clearTimeout);
    for (const note of [...this.#otherNotes.keys()]) this.#releaseOther(note);
  }

  #askForAnswer() {
    let detail = 'Play the phrase back on the keyboard.';
    if (this.step?.fromMemory) {
      detail = `Play ${this.step.hand ? `the ${this.step.hand}` : 'the song'} from memory. Replay the phrase if you get stuck.`;
    } else if (this.step?.hand) {
      detail = `Play the ${this.step.hand}. The app adds the other hand as you go.`;
    }
    this.matched = 0;
    this.wrongNote = undefined;
    this.#setPhase('answer', 'Your turn', detail);
  }

  #checkAnswer(note) {
    if (note !== this.#phrase[this.matched]) {
      const keepPlace = this.step?.keepPlace;
      if (!keepPlace) this.matched = 0;
      this.wrongNote = note;
      this.misses++;
      const advice = keepPlace ? 'Try that note again.' : 'Start the phrase from the beginning.';
      this.#setPhase('answer', 'Try again', `You played ${noteName(note)}. ${advice}`);
      return;
    }
    this.wrongNote = undefined;
    this.#playOtherHand(this.matched);
    this.matched++;
    if (this.matched < this.#phrase.length) {
      this.#setPhase('answer', 'Your turn', `${this.matched} of ${this.#phrase.length} notes correct.`);
      return;
    }
    this.#finishNote();
    if (this.song) this.#completeSongPhrase();
    else this.#completePhrase();
  }

  #completePhrase() {
    const entry = this.#history[this.#historyIndex];
    if (!entry.counted) {
      entry.counted = true;
      this.#progress.addPhrase();
    }
    const upcoming = this.#history[this.#historyIndex + 1]?.exercise ?? this.#nextExercise();
    let detail = 'Get ready for the next phrase.';
    if (upcoming.index > entry.exercise.index) {
      detail = `Level ${upcoming.index + 1} unlocked.`;
    } else if (upcoming.length > entry.exercise.length) {
      detail = `Your next phrase has ${upcoming.length} notes.`;
    }
    this.#setPhase('complete', 'Phrase complete', detail);
    this.#timer = setTimeout(() => this.start(), NEXT_PHRASE_MS);
  }

  #completeSongPhrase() {
    const { song, stepIndex, step } = this;
    if (this.phraseIndex >= this.#runProgress) {
      this.#runProgress = this.phraseIndex + 1;
      this.#progress.recordStep(song, stepIndex, this.#runProgress);
    }
    if (this.phraseIndex + 1 < step.phrases.length) {
      if (step.fromMemory) {
        this.start();
        return;
      }
      this.#setPhase('complete', 'Phrase complete', 'Get ready for the next phrase.');
      this.#timer = setTimeout(() => this.start(), NEXT_PHRASE_MS);
      return;
    }
    const next = song.steps[stepIndex + 1];
    const title = next ? 'Step complete' : 'Song complete';
    const detail = next ? `You finished “${step.title}”. Next: “${next.title}”.` : `You played all of ${song.title}.`;
    this.#setPhase('complete', title, detail);
    this.#timer = setTimeout(() => this.selectStep(next ? stepIndex + 1 : stepIndex, title, detail), NEXT_STEP_MS);
  }

  #pressShortcut() {
    if (this.phase === 'idle') return;
    const now = performance.now();
    if (this.#lastShortcut === undefined || now - this.#lastShortcut > DOUBLE_PRESS_MS) {
      this.#lastShortcut = now;
      return;
    }
    this.#lastShortcut = undefined;
    if (this.song) {
      if (this.phraseIndex === 0) return;
      this.phraseIndex--;
    } else {
      if (this.#historyIndex < 1) return;
      this.#historyIndex--;
    }
    this.#playSelectedPhrase();
  }

  #setPhase(phase, title, detail) {
    this.phase = phase;
    this.title = title;
    this.detail = detail;
    this.#onChange();
  }
}
