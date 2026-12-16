// Stands in for a MIDI output when no piano is connected, so it takes the same messages.
export function createBrowserPiano() {
  const voices = new Map();
  let context;
  let master;

  function resume() {
    if (context && context.state !== 'running') context.resume();
  }

  function release(note) {
    const voice = voices.get(note);
    if (!voice) return;
    voices.delete(note);
    const end = Math.max(context.currentTime, voice.start + .12);
    voice.gain.gain.setTargetAtTime(0, end, .07);
    for (const string of voice.strings) string.stop(end + .6);
  }

  function strike(note, velocity) {
    if (!context) {
      context = new AudioContext();
      master = context.createDynamicsCompressor();
      master.connect(context.destination);
    }
    resume();
    release(note);

    const start = context.currentTime;
    const frequency = 440 * 2 ** ((note - 69) / 12);
    const duration = 5 * 2 ** ((60 - note) / 24);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(.25 * velocity / 127, start + .004);
    gain.connect(master);

    // Upper partials are slightly sharp and fade sooner, as on real strings.
    const strings = [];
    for (let partial = 1; partial <= 12; partial++) {
      const pitch = frequency * partial * Math.sqrt(1 + .0004 * partial ** 2);
      if (pitch > 12000) break;
      const fade = duration / (1 + .4 * (partial - 1));
      const string = context.createOscillator();
      const level = context.createGain();
      string.frequency.value = pitch;
      level.gain.setValueAtTime(partial ** -(.8 + note / 100), start);
      level.gain.exponentialRampToValueAtTime(.0001, start + fade);
      string.connect(level).connect(gain);
      string.start(start);
      string.stop(start + fade);
      strings.push(string);
    }
    voices.set(note, { gain, strings, start });
  }

  // Touch browsers only allow audio to start once the finger lifts.
  document.addEventListener('pointerup', resume);

  return {
    state: 'connected',
    send([status, note, velocity]) {
      if (status === 0x90) strike(note, velocity);
      else release(note);
    },
  };
}
