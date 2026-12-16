// Follows which notes are held down, from the messages a MIDI piano sends.
export class HeldNotes {
  #held = new Set(); // Each channel holds its own notes.

  get notes() {
    return new Set([...this.#held].map(key => key % 128));
  }

  // Returns the note if this message newly struck one.
  receive([status, note, velocity]) {
    const command = status & 0xf0;
    const channel = status & 0x0f;
    const key = channel * 128 + note;
    if (command === 0xb0 && (note === 120 || note === 123)) {
      for (const held of this.#held) {
        if (Math.floor(held / 128) === channel) this.#held.delete(held);
      }
    } else if (command === 0x90 && velocity > 0) {
      const isNew = !this.#held.has(key);
      this.#held.add(key);
      if (isNew) return note;
    } else if (command === 0x80 || command === 0x90) {
      this.#held.delete(key);
    }
  }

  clear() {
    this.#held.clear();
  }
}
