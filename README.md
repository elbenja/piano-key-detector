# Piano Key Detector

[Open Piano Monitor](https://byear.silverdesk.com/piano-monitor.html) or [practice with Play It By Ear](https://byear.silverdesk.com/).

A browser app for the Casio Privia PX-S1100 and other USB MIDI keyboards. Play any of the 88 keys (A0–C8) to see it highlighted on the piano and on the grand staff. Chords display all held notes.

Open the app in desktop Chrome or MIDIWeb Browser, pair or plug in your piano, then choose **Connect MIDI** in the top bar. The app uses the same device for note detection and playback. If several MIDI devices are available, choose your piano in the device menu.

Press a key on screen to play it through the connected piano. Without a MIDI piano, both pages use a built-in browser piano sound, and you can answer Play It By Ear phrases on the on-screen keys. On a computer, the letters on the keys play them too.

Play It By Ear teaches songs. It opens the first one you haven't finished, and the **Song** menu has the rest. Each song starts with its most repeated patterns, continues with longer sections, and ends with the whole song from memory. Each stage covers the right hand, then the left, and the app plays the other hand along with you.

You can practice without touching the screen. The **Shortcuts** button shows this list too:

| Action | 88-key piano | Computer |
| --- | --- | --- |
| Play the melody (again) | A0, the lowest key | Space |
| See or hide its notes | B♭0 | Shift + H |
| Go back to the previous melody | B0 | Left arrow |

To add a song, put a MIDI file in `midi-songs/` with the melody in the first track and, if there is one, the left hand in the second. The file name sets the order and the title, so `3-silent-night.mid` becomes "Silent Night", the third song. Songs go from simple to complex, so give a new one the number that fits its difficulty and renumber the ones after it. `build-songs.mjs` finds the patterns and sections. Files with chords in the first track are skipped.

## Development

The app is plain HTML, CSS and JavaScript modules, with no dependencies and no bundler.

```
npm run build   # Turns the MIDI files into public/songs.json. Run it once first.
npm start       # Serves the app at http://localhost:8123.
npm test        # Checks the practice rules, note names and MIDI handling.
```

| Folder | What is in it |
| --- | --- |
| `public/js/core/` | The rules: notes, progress and the practice session. No page code, so it runs in tests. |
| `public/js/io/` | Sound and MIDI. |
| `public/js/ui/` | One component per file: piano, menus, phrase dots, staff, moving background. They don't know about each other. |
| `public/js/pages/` | One file per page. It connects the parts above. |
| `public/styles/` | `tokens.css` holds every color and font, and the shared radii. `base.css` and `piano.css` are shared, and each page has its own file. |

`PracticeSession` holds the state of a practice. Pages read it and redraw when it reports a change, and nothing else changes it.

Netlify runs `npm run build`, then serves `public/`. The security policy in `netlify.toml` only allows scripts from the site itself and GoatCounter, which counts visits, so keep scripts in files and not inline.
