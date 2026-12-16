const PREFERRED = /casio|privia|px[- ]?s1100|wu[- ]?bt10/i;

// "PX-S1100 In" and "PX-S1100 Out" belong to the same piano.
const deviceName = port => (port.name ?? '').trim().replace(/[\s:-]+(?:input|output|in|out)$/i, '').toLowerCase();
const isSameDevice = (a, b) => deviceName(a) !== '' && deviceName(a) === deviceName(b);

// Uses the ports the player chose, or else the likeliest piano.
export function choosePorts({ inputs, outputs, inputId, outputId }) {
  const input = inputs.find(port => port.id === inputId)
    ?? inputs.find(port => PREFERRED.test(port.name))
    ?? inputs.find(port => outputs.some(other => isSameDevice(port, other)))
    ?? inputs[0];
  const output = outputs.find(port => port.id === outputId)
    ?? outputs.find(port => input && isSameDevice(port, input))
    ?? outputs.find(port => PREFERRED.test(port.name))
    ?? outputs[0];
  return { input, output };
}

// Finds the piano and keeps following it as devices come and go.
// `status` is 'idle', 'asking', 'waiting', 'connected' or 'error'.
export class MidiConnection {
  status = 'idle';
  message = '';
  inputs = [];
  outputs = [];
  input = undefined;
  output = undefined;

  #access;
  #chosen = {};
  #onMessage;
  #listeners = [];

  constructor({ onMessage }) {
    this.#onMessage = onMessage;
  }

  // Calls the listener with `true` when the input or output itself changed.
  onChange(listener) {
    this.#listeners.push(listener);
  }

  async connect() {
    if (!navigator.requestMIDIAccess) {
      this.#report('error', 'For MIDI, open this app in MIDIWeb Browser on iPad or Chrome on a desktop.');
      return;
    }
    try {
      if (!this.#access) {
        this.#report('asking', 'Allow MIDI access when your browser asks.');
        this.#access = await navigator.requestMIDIAccess({ sysex: false });
        this.#access.onstatechange = () => this.#sync();
      }
      this.#sync();
    } catch (error) {
      this.#report('error', ['NotAllowedError', 'SecurityError'].includes(error.name)
        ? 'Allow MIDI access in your browser, then try again.'
        : 'Check your MIDI connection, then try again.');
    }
  }

  // Without an output choice, the output follows the input's device.
  choose({ inputId, outputId }) {
    this.#chosen = inputId ? { inputId } : { ...this.#chosen, outputId };
    this.#sync();
  }

  #sync() {
    const connected = ports => [...ports.values()].filter(port => port.state === 'connected');
    this.inputs = connected(this.#access.inputs);
    this.outputs = connected(this.#access.outputs);
    const { input, output } = choosePorts({ inputs: this.inputs, outputs: this.outputs, ...this.#chosen });
    const changed = input !== this.input || output !== this.output;
    if (input !== this.input) {
      if (this.input) this.input.onmidimessage = null;
      if (input) input.onmidimessage = ({ data }) => this.#onMessage(data);
    }
    this.input = input;
    this.output = output;
    if (input || output) this.#report('connected', '', changed);
    else this.#report('waiting', 'No MIDI piano found. You can play with the browser piano.', changed);
  }

  #report(status, message, portsChanged = false) {
    this.status = status;
    this.message = message;
    for (const listener of this.#listeners) listener(portsChanged);
  }
}
