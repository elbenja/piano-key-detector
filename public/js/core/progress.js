const PHRASES_KEY = 'echo-keys-completed-phrases';
const SONGS_KEY = 'echo-keys-song-steps';

// Remembers what has been completed. The keys keep the app's first name, so
// progress saved before the rename still loads. When storage is blocked,
// progress lasts for the page session.
export class Progress {
  #storage;
  #songs;

  constructor(storage = () => localStorage) {
    this.#storage = storage;
    const count = Number(this.#read(PHRASES_KEY));
    this.completedPhrases = Number.isSafeInteger(count) && count >= 0 ? count : 0;
    this.#songs = this.#read(SONGS_KEY) ?? {};
  }

  addPhrase() {
    this.completedPhrases++;
    this.#write(PHRASES_KEY, this.completedPhrases);
  }

  phrasesDone(song, stepIndex) {
    return this.#songs[song.id]?.[stepIndex] ?? 0;
  }

  recordStep(song, stepIndex, phrases) {
    const done = this.#songs[song.id] ??= song.steps.map(() => 0);
    done[stepIndex] = Math.max(done[stepIndex] ?? 0, phrases);
    this.#write(SONGS_KEY, this.#songs);
  }

  isStepFinished(song, stepIndex) {
    return this.phrasesDone(song, stepIndex) >= song.steps[stepIndex].phrases.length;
  }

  // The first step that is not finished yet, or -1.
  openStep(song) {
    return song.steps.findIndex((_, index) => !this.isStepFinished(song, index));
  }

  isStepLocked(song, stepIndex) {
    const open = this.openStep(song);
    return open !== -1 && stepIndex > open;
  }

  #read(key) {
    try {
      return JSON.parse(this.#storage().getItem(key));
    } catch {
      return null;
    }
  }

  #write(key, value) {
    try {
      this.#storage().setItem(key, JSON.stringify(value));
    } catch {
      // Progress remains available for this page session.
    }
  }
}
