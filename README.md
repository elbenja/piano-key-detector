# Piano Key Detector

[Open Piano Monitor](https://privia-key-detector.netlify.app/piano-monitor.html) or [practice by ear with Echo Keys](https://privia-key-detector.netlify.app/).

A browser app for the Casio Privia PX-S1100 and other USB MIDI keyboards. Play any of the 88 keys (A0–C8) to see it highlighted on the piano and on the grand staff. Chords display all held notes.

Open the app in desktop Chrome or MIDIWeb Browser, pair or plug in your piano, then choose **Connect MIDI** in the top bar. The app uses the same device for note detection and playback. If several MIDI devices are available, choose your piano in the device picker.

Press a key on screen to play it through the connected piano. Without a MIDI piano, both pages use a built-in browser piano sound, and you can answer Echo Keys phrases on the on-screen keys.

Echo Keys can also teach a song phrase by phrase: pick one from the **Songs** list. To add a song, put a MIDI file with a single-note melody in `midi-songs/`. The file name sets the order and the title, so `6-fur-elise.mid` becomes "Fur Elise". Every two bars become one phrase. Files with chords or two hands are skipped, so add a version with only the melody.

Netlify runs `node build-songs.mjs` to turn the MIDI files into `public/songs.json` and `node build-headers.mjs` to generate the script policy, then serves the static files in `public/`. Run `node build-songs.mjs` once before serving `public/` locally.
