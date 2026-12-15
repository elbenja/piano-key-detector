# Piano Key Detector

[Open Piano Monitor](https://privia-key-detector.netlify.app/piano-monitor.html) or [practice by ear with Echo Keys](https://privia-key-detector.netlify.app/).

A browser app for the Casio Privia PX-S1100 and other USB MIDI keyboards. Play any of the 88 keys (A0–C8) to see it highlighted on the piano and on the grand staff. Chords display all held notes.

Open the app in desktop Chrome or MIDIWeb Browser, pair or plug in your piano, then choose **Connect MIDI** in the top bar. The app uses the same device for note detection and playback. If several MIDI devices are available, choose your piano in the device picker.

Press a key on screen to play it through the connected piano. Without a MIDI piano, both pages use a built-in browser piano sound, and you can answer Echo Keys phrases on the on-screen keys.

Echo Keys can also teach a song: pick one from the **Songs** list. Each song starts with its most repeated patterns, continues with longer sections, and ends with the whole song from memory. Each stage covers the right hand, then the left, and the app plays the other hand along with you.

To add a song, put a MIDI file in `midi-songs/` with the melody in the first track and, if there is one, the left hand in the second. The file name sets the order and the title, so `10-silent-night.mid` becomes "Silent Night". `build-songs.mjs` finds the patterns and sections. Files with chords in the first track are skipped.

Netlify runs `node build-songs.mjs` to turn the MIDI files into `public/songs.json` and `node build-headers.mjs` to generate the script policy, then serves the static files in `public/`. Run `node build-songs.mjs` once before serving `public/` locally.
