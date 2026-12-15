# Piano Key Detector

[Open Piano Key Detector](https://privia-key-detector.netlify.app/)

A browser app for the Casio Privia PX-S1100 and other USB MIDI keyboards. Play any of the 88 keys (A0–C8) to see it highlighted on the piano and on the grand staff. Chords display all held notes.

- **MIDI:** Open the app in desktop Chrome over HTTPS, connect and power on the piano, then choose **Connect MIDI** and allow access.
- **Play on the piano:** After connecting MIDI, select your piano under **Play keys through**. Press an on-screen key to hear it through your piano. On iPad, open the site in MIDIWeb Browser and connect your piano there first.
- **Microphone:** Choose **Use microphone**, allow access, and play one note at a time near your device. Choose **Stop microphone** when you finish.

Both inputs are processed in your browser. You can also press a key on the on-screen piano to preview it.

Netlify runs `node build-headers.mjs` to generate the script policy, then serves the static files in `public/`.
