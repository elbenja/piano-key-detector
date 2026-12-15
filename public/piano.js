const firstNote = 21;
const lastNote = 108;
const whiteKeyCount = 52;
const pitchNames = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const flatNames = { 1: "D♭", 3: "E♭", 6: "G♭", 8: "A♭", 10: "B♭" };
const staffDegrees = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];

const keyboard = document.getElementById("keyboard");
const chartScroll = document.getElementById("chart-scroll");
const canvas = document.getElementById("staff");
const ctx = canvas.getContext("2d");
const notes = document.getElementById("notes");
const connection = document.getElementById("connection");
const statusText = document.getElementById("status-text");
const hint = document.getElementById("hint");
const connectButton = document.getElementById("connect");
const inputPicker = document.getElementById("inputs");

const keys = new Map();
const held = new Set();
const previews = new Map();
let tabStop = 60;
let sounding = [];
let staffWidth = 0;
let midiAccess;
let activeInput;
let preferredId;

function buildKeyboard() {
  let whiteCount = 0;
  for (let note = firstNote; note <= lastNote; note++) {
    const pitch = note % 12;
    const octave = Math.floor(note / 12) - 1;
    const name = pitchNames[pitch] + octave;
    const isBlack = pitch in flatNames;
    const position = (whiteCount + (isBlack ? 0 : 0.5)) / whiteKeyCount;
    const key = document.createElement("button");
    key.type = "button";
    key.className = isBlack ? "key black" : "key";
    key.dataset.note = note;
    key.tabIndex = note === tabStop ? 0 : -1;
    key.title = isBlack ? name + " / " + flatNames[pitch] + octave : name;
    key.setAttribute("aria-label", note === 60 ? "C4, middle C" : key.title);
    if (isBlack) {
      key.style.setProperty("--position", position * 100 + "%");
    } else {
      if (pitch === 0 || note === firstNote) key.textContent = name;
      if (note === 60) key.classList.add("middle-c");
      whiteCount++;
    }
    keys.set(note, { key, name, position, isBlack, degree: octave * 7 + staffDegrees[pitch] });
    keyboard.append(key);
  }
}

function drawStaff() {
  if (!staffWidth) return;
  const step = 4;
  const top = 83;
  const yFor = degree => top + (38 - degree) * step;
  const line = (x1, y1, x2, y2) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };

  ctx.clearRect(0, 0, staffWidth, 234);
  ctx.lineWidth = 1;
  for (let note = 24; note < lastNote; note += 12) {
    const x = Math.round(keys.get(note).position * staffWidth) + .5;
    ctx.strokeStyle = note === 60 ? "#c98c78" : "#e1ddd2";
    ctx.setLineDash([2, 4]);
    line(x, 4, x, 223);
  }

  ctx.setLineDash([]);
  ctx.strokeStyle = "#b8b3a6";
  for (const staffTop of [38, 26]) {
    for (let offset = 0; offset <= 8; offset += 2) {
      const y = Math.round(yFor(staffTop - offset)) + .5;
      line(0, y, staffWidth, y);
    }
  }

  ctx.fillStyle = "#5b5b50";
  ctx.font = '32px "Apple Symbols", "Segoe UI Symbol", serif';
  ctx.textBaseline = "alphabetic";
  ctx.fillText("𝄞", 7, yFor(30));
  ctx.fillText("𝄢", 7, yFor(18) - 10);

  ctx.fillStyle = "#9e412c";
  ctx.strokeStyle = "#9e412c";
  for (const note of sounding) {
    const { position, degree, isBlack } = keys.get(note);
    const x = position * staffWidth;
    const y = yFor(degree);
    const [low, high] = degree >= 28 ? [30, 38] : [18, 26];

    for (let ledger = low - 2; ledger >= degree; ledger -= 2) {
      line(x - 6.5, yFor(ledger), x + 6.5, yFor(ledger));
    }
    for (let ledger = high + 2; ledger <= degree; ledger += 2) {
      line(x - 6.5, yFor(ledger), x + 6.5, yFor(ledger));
    }

    const stemUp = degree < (low + high) / 2;
    const stemX = x + (stemUp ? 4 : -4);
    line(stemX, y, stemX, y + (stemUp ? -22 : 22));
    ctx.beginPath();
    ctx.ellipse(x, y, 4.9, 3.2, -.31, 0, Math.PI * 2);
    ctx.fill();
    if (isBlack) {
      ctx.font = '13px "Apple Symbols", "Segoe UI Symbol", serif';
      ctx.fillText("♯", x - 11, y + 4);
    }
  }
}

function renderNotes() {
  const playing = new Set(previews.values());
  for (const channelNote of held) playing.add(channelNote % 128);
  sounding = [...playing].sort((a, b) => a - b);

  for (const [note, { key }] of keys) key.classList.toggle("is-playing", playing.has(note));
  notes.classList.toggle("is-idle", sounding.length === 0);
  notes.replaceChildren(...sounding.map(note => {
    const tag = document.createElement("span");
    tag.textContent = keys.get(note).name;
    return tag;
  }));
  if (!sounding.length) notes.textContent = "Play a note";
  drawStaff();
}

function onMidiMessage(event) {
  const [status, note, velocity] = event.data;
  const command = status & 0xf0;
  const channel = status & 0x0f;
  const noteOn = command === 0x90 && velocity > 0;
  if (command === 0xb0 && (note === 120 || note === 123)) {
    for (const channelNote of held) {
      if (Math.floor(channelNote / 128) === channel) held.delete(channelNote);
    }
  } else if ((command === 0x80 || command === 0x90) && keys.has(note) && velocity !== undefined) {
    const channelNote = channel * 128 + note;
    if (noteOn) held.add(channelNote);
    else held.delete(channelNote);
  } else {
    return;
  }
  renderNotes();
  if (noteOn && chartScroll.scrollWidth > chartScroll.clientWidth) {
    const x = keys.get(note).position * chartScroll.scrollWidth;
    const left = chartScroll.scrollLeft;
    const right = left + chartScroll.clientWidth;
    if (x < left + 14 || x > right - 14) {
      chartScroll.scrollLeft = x - chartScroll.clientWidth / 2;
    }
  }
}

function showConnection(state, title, instruction) {
  connection.dataset.state = state;
  statusText.textContent = title;
  hint.textContent = instruction;
}

function syncInputs() {
  const available = [...midiAccess.inputs.values()].filter(input => input.state === "connected");
  const selected = available.find(input => input.id === preferredId)
    ?? available.find(input => /casio|px[- ]?s1100/i.test(input.name))
    ?? available[0];

  if (activeInput !== selected) {
    if (activeInput) activeInput.onmidimessage = null;
    activeInput = selected;
    held.clear();
    renderNotes();
    if (activeInput) activeInput.onmidimessage = onMidiMessage;
  }

  inputPicker.replaceChildren(...available.map(input => new Option(input.name || "MIDI input", input.id)));
  inputPicker.value = selected?.id ?? "";
  inputPicker.hidden = available.length < 2;
  connectButton.hidden = Boolean(selected);

  if (selected) {
    showConnection("connected", "MIDI connected", selected.name || "MIDI input");
  } else {
    showConnection("waiting", "Waiting for piano", "Connect and power on the piano. This list updates automatically.");
    connectButton.textContent = "Refresh";
  }
}

connectButton.addEventListener("click", async () => {
  if (!navigator.requestMIDIAccess) {
    showConnection("error", "MIDI unavailable", "Open the app in Google Chrome.");
    return;
  }

  connectButton.disabled = true;
  try {
    if (!midiAccess) {
      showConnection("waiting", "Requesting MIDI access", "Respond to the MIDI permission prompt in Chrome.");
      midiAccess = await navigator.requestMIDIAccess({ sysex: false });
      midiAccess.onstatechange = syncInputs;
    }
    syncInputs();
  } catch (error) {
    const message = ["NotAllowedError", "SecurityError"].includes(error.name)
      ? "Allow MIDI access in Chrome’s site settings, then try again."
      : "Check the piano’s USB cable, then try again.";
    showConnection("error", "MIDI access unavailable", message);
  } finally {
    connectButton.disabled = false;
  }
});

inputPicker.addEventListener("change", () => {
  preferredId = inputPicker.value;
  syncInputs();
});

function moveTabStop(note) {
  keys.get(tabStop).key.tabIndex = -1;
  tabStop = note;
  const { key } = keys.get(note);
  key.tabIndex = 0;
  key.focus({ preventScroll: true });
  key.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function endPreview(id) {
  if (previews.delete(id)) renderNotes();
}

keyboard.addEventListener("pointerdown", event => {
  const key = event.target.closest(".key");
  if (!key || event.button !== 0) return;
  event.preventDefault();
  const note = Number(key.dataset.note);
  moveTabStop(note);
  key.setPointerCapture(event.pointerId);
  previews.set(event.pointerId, note);
  renderNotes();
});

for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"]) {
  keyboard.addEventListener(eventName, event => endPreview(event.pointerId));
}

keyboard.addEventListener("keydown", event => {
  const directions = {
    ArrowLeft: Math.max(firstNote, tabStop - 1),
    ArrowRight: Math.min(lastNote, tabStop + 1),
    Home: firstNote,
    End: lastNote,
  };
  if (event.key in directions) {
    event.preventDefault();
    moveTabStop(directions[event.key]);
  } else if (event.key === " " || event.key === "Enter") {
    event.preventDefault();
    previews.set(event.key, Number(event.target.dataset.note));
    renderNotes();
  }
});

keyboard.addEventListener("keyup", event => endPreview(event.key));
keyboard.addEventListener("focusout", () => {
  endPreview(" ");
  endPreview("Enter");
});

buildKeyboard();
new ResizeObserver(() => {
  const pixels = window.devicePixelRatio || 1;
  staffWidth = canvas.clientWidth;
  canvas.width = Math.round(staffWidth * pixels);
  canvas.height = Math.round(canvas.clientHeight * pixels);
  ctx.setTransform(pixels, 0, 0, pixels, 0, 0);
  drawStaff();
}).observe(canvas);

if (chartScroll.scrollWidth > chartScroll.clientWidth) {
  chartScroll.scrollLeft = chartScroll.scrollWidth * keys.get(60).position - chartScroll.clientWidth / 2;
}
