# Piano Key Detector

[Open Piano Key Detector](https://privia-key-detector.netlify.app/)

A browser app for the Casio Privia PX-S1100 and other USB MIDI keyboards. Play any of the 88 keys (A0–C8) to see it highlighted on the piano and on the grand staff. Chords display all held notes.

Open the app in desktop Chrome over HTTPS, connect and power on the piano, then choose **Connect MIDI** and allow access. You can also press a key on the on-screen piano to preview it. MIDI input is processed in your browser.

Netlify runs `node build-headers.mjs` to generate the script policy, then serves the static files in `public/`.
