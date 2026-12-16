// The MIDI part of the header: what is connected, a button to connect, and
// device pickers when there is more than one to choose from.
export class MidiControls {
  #connection;
  #status;
  #button;
  #message;
  #pickers;

  constructor(root, connection) {
    this.#connection = connection;
    root.classList.add('midi');
    root.innerHTML = `
      <span class="midi-status" role="status"></span>
      <select aria-label="MIDI input" hidden></select>
      <select aria-label="MIDI output" hidden></select>
      <button class="button" type="button"></button>
      <p class="midi-message" role="status" hidden></p>`;
    this.#status = root.querySelector('.midi-status');
    this.#button = root.querySelector('button');
    this.#message = root.querySelector('.midi-message');
    const [input, output] = root.querySelectorAll('select');
    this.#pickers = { input, output };

    this.#button.addEventListener('click', () => connection.connect());
    input.addEventListener('change', () => connection.choose({ inputId: input.value }));
    output.addEventListener('change', () => connection.choose({ outputId: output.value }));
    connection.onChange(() => this.render());
    this.render();
  }

  render() {
    const { status, message, input, output, inputs, outputs } = this.#connection;
    const connected = status === 'connected';
    this.#status.textContent = connected ? (input ?? output).name || 'MIDI connected' : 'Browser piano';
    this.#status.classList.toggle('is-connected', connected);
    this.#button.textContent = status === 'waiting' ? 'Refresh MIDI' : 'Connect MIDI';
    this.#button.disabled = status === 'asking';
    this.#button.hidden = connected;
    this.#message.textContent = message;
    this.#message.hidden = !message;
    this.#fill(this.#pickers.input, inputs, input);
    this.#fill(this.#pickers.output, outputs, output);
  }

  #fill(picker, ports, selected) {
    picker.hidden = ports.length < 2;
    picker.replaceChildren(...ports.map(port => new Option(port.name || 'Unnamed MIDI port', port.id)));
    picker.value = selected?.id ?? '';
  }
}
