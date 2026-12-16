// Whatever makes the sound: a MIDI output or the browser piano.
// `onPlay(note, velocity, source)` reports each note, where the source is
// 'prompt' for notes the app plays and 'key' for on-screen keys.
export class Instrument {
  constructor(output, onPlay = () => {}) {
    this.output = output;
    this.onPlay = onPlay;
  }

  // Returns whether the note could be played.
  play(note, velocity, source) {
    if (!this.#send([0x90, note, velocity])) return false;
    this.onPlay(note, velocity, source);
    return true;
  }

  stop(note) {
    this.#send([0x80, note, 0]);
  }

  #send(message) {
    if (this.output.state !== 'connected') return false;
    try {
      this.output.send(message);
      return true;
    } catch {
      // The port may have disconnected before its state-change event arrived.
      return false;
    }
  }
}
