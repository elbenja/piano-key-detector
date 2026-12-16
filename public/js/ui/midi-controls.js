// The MIDI part of the header: what is connected, a button to connect, and a
// device picker when there is more than one to choose from.
export class MidiControls {
  #connection;
  #status;
  #button;
  #message;
  #picker;

  constructor(root, connection) {
    this.#connection = connection;
    root.classList.add('midi');
    root.innerHTML = `
      <span class="midi-status" role="status"></span>
      <select aria-label="MIDI device" hidden></select>
      <button class="button" type="button"></button>
      <p class="midi-message" role="status" hidden></p>`;
    this.#status = root.querySelector('.midi-status');
    this.#button = root.querySelector('button');
    this.#message = root.querySelector('.midi-message');
    this.#picker = root.querySelector('select');

    this.#button.addEventListener('click', () => connection.connect());
    this.#picker.addEventListener('change', () => connection.choose(this.#picker.value));
    connection.onChange(() => this.render());
    this.render();
  }

  render() {
    const { status, message, input, output, inputs } = this.#connection;
    const connected = status === 'connected';
    const hasChoice = inputs.length > 1;
    // The picker already names the device.
    this.#status.textContent = !connected ? 'Browser piano' : hasChoice ? '' : (input ?? output).name || 'MIDI connected';
    this.#status.classList.toggle('is-connected', connected);
    this.#button.textContent = status === 'waiting' ? 'Refresh MIDI' : 'Connect MIDI';
    this.#button.disabled = status === 'asking';
    this.#button.hidden = connected;
    this.#message.textContent = message;
    this.#message.hidden = !message;
    this.#picker.hidden = !hasChoice;
    this.#picker.replaceChildren(...inputs.map(port => new Option(port.name || 'Unnamed MIDI device', port.id)));
    this.#picker.value = input?.id ?? '';
  }
}
