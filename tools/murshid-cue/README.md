# MurshidCue

A small macOS menu bar app for the live two-person Murshid pitch. It sits at the top centre of the
MacBook screen (around the notch), listens to the microphone, follows the pitch script, and when
the speakers say the closing words of the current slide it sends "next slide" to Keynote or
PowerPoint. It never takes keyboard focus from the presentation.

**Status: this has not been run on a real Mac yet.** It was written on Linux without a Swift
compiler. GitHub Actions compiles it, runs the unit tests and builds the app on a macOS runner.
Rehearse with it at least once before the real pitch, and keep a clicker or the arrow keys ready.

## Download

1. Open the repository on GitHub, go to **Actions**, pick the latest green run of
   **MurshidCue (macOS notch app)**, and download the **MurshidCue** artifact.
2. Unzip it. You get a zip inside a zip from GitHub: unzip again to get `MurshidCue.app`.
3. Move `MurshidCue.app` to `/Applications` (or anywhere).

To build it yourself on a Mac with Xcode 15 or later: `tools/murshid-cue/Support/build-app.sh`.
The app lands in `tools/murshid-cue/build/MurshidCue.app`.

## First run

The app is signed ad hoc (no Apple Developer ID), so macOS blocks a normal double click.

- Right-click `MurshidCue.app` and choose **Open**, then **Open** again. On macOS 15 you may need
  System Settings > Privacy & Security > **Open Anyway**.
- Or, in Terminal: `xattr -dr com.apple.quarantine /Applications/MurshidCue.app`

There is no Dock icon. Look for **Cue** in the menu bar and a small black bar at the top centre of
the screen.

Permissions macOS asks for:

| Permission | Why | Where to fix it |
| --- | --- | --- |
| Microphone | to hear the speakers | System Settings > Privacy & Security > Microphone |
| Speech Recognition | Apple engine only | System Settings > Privacy & Security > Speech Recognition |
| Accessibility | "Frontmost app (arrow key)" mode, and following your own arrow keys or clicker | System Settings > Privacy & Security > Accessibility |
| Automation | Keynote or PowerPoint mode (asked the first time a slide is sent) | System Settings > Privacy & Security > Automation |

Because the app is signed ad hoc, every new build counts as a new app for Accessibility. After
updating, remove MurshidCue from the Accessibility list with the minus button and add it again.

For on-device recognition (no internet, no one-minute limit), turn on Dictation once in System
Settings > Keyboard so macOS downloads the English speech model. Without it, Apple's engine uses
Apple's servers and needs internet.

## Running the pitch

1. Open the deck (`Murshid-pitch-deck.pptx`) in Keynote or PowerPoint. The deck must have no
   builds or animations: one "next" must be one slide.
2. In the menu bar, **Cue > Send to**, pick:
   - **Keynote** or **PowerPoint**: sends AppleScript to that app (Automation permission).
   - **Frontmost app (arrow key)**: presses the right arrow key in whatever app is in front
     (Accessibility permission). Works with Keynote, PowerPoint, Google Slides in a browser, PDF viewers.
3. Start the slideshow on slide 1.
4. Press **Start** on the notch panel (hover over the bar to open it) or **Cue > Start listening**.
   The dot turns red and the level bar moves when you talk.
5. Present. When the closing words of a slide are heard, the slide moves on.

Manual fallback, any time:

- The panel's **◀** and **▶** buttons, or **Cue > Previous slide / Next slide**. These move the
  deck and the follower together.
- Your clicker or arrow keys. With **Follow my arrow keys and clicker** on (the default) and
  Accessibility allowed, the follower moves with you, so it stays on the same slide as the deck.
- **Cue > Reset to slide 1** resets only the follower. Restart the slideshow yourself.

The panel shows the slide number, the cue it is listening for, the last words heard, and which
rule moved the last slide. If something needs your attention (a permission, Keynote not playing),
it shows an orange line.

If the slideshow covers the panel on the laptop screen, put the slideshow on the projector and keep
the presenter view on the laptop, or use Keynote's Play > In Window.

## How cues work

Each slide in `script.json` has `lines` (who says what) and `advance_cue`, the last words of the
slide. The follower moves to the next slide when, after at least 35% of the slide's words were
heard:

1. **Cue**: the cue words are heard in order, with one word allowed to be missing or misheard
   (4-word cues fire on the third word, about half a second before the end).
2. **Closing words**: if the cue itself was misheard, 6 of the slide's last 8 words in order,
   plus 2 more words after them (about a second late).
3. **Next slide's opening**: if the whole ending was missed, 6 of the next slide's first 8 words
   (about 2 to 3 seconds late).
4. **Catch-up**: if that was missed too, the next slide's ending moves two slides at once.

The same phrase cannot move two slides (1.2 s cooldown). A slide with `"advance_cue": null` never
moves by itself, and neither does the last slide.

Small spelling differences are tolerated for words of 4 letters or more ("lyve" for "live").
Short words must match exactly.

`Support/matcher_sim.py` is a Python copy of the matcher with a simulation of the real script
(clean, with 5% dropped and 5% misspelled words, and in 3-second chunks). Run
`python3 Support/matcher_sim.py` from this folder.

**Auto-advance off**: the app only shows a yellow NEXT when the cue is heard. You move the slide.

## Loading a new script

**Cue > Load script JSON…** and pick a file in the same shape as `script.json`:

```json
{
  "title": "Murshid pitch",
  "speakers": ["Daniel", "Vardan"],
  "slides": [
    {"n": 1, "id": "cover", "headline": "Murshid",
     "lines": [{"who": "Daniel", "text": "Hi, I'm Daniel."}],
     "advance_cue": "real and it's live"}
  ]
}
```

Extra keys are ignored. The app remembers the file. **Cue > Use the built-in script** goes back
to the script built into the app. Cues work best when they are the last 4 words of the slide and
do not appear earlier in the same slide.

After editing `script.json` in this folder, run `python3 Support/embed_script.py` to update the
copy compiled into the app (CI does this too).

## OpenAI engine (optional)

**Cue > Engine > OpenAI (needs key)**, then **Set OpenAI API key…**. The key is stored in this
Mac's user defaults for MurshidCue (not the Keychain). The app also reads `OPENAI_API_KEY` from
the environment when started from Terminal (`open` does not pass it; run
`/Applications/MurshidCue.app/Contents/MacOS/MurshidCue`).

It sends 3-second chunks of audio (16 kHz mono WAV) to `https://api.openai.com/v1/audio/transcriptions`,
so slides move 2 to 4 seconds after the cue is spoken. Silent chunks are not sent. The model is
`gpt-4o-mini-transcribe`; change it with
`defaults write com.murshid.cue openAIModel gpt-4o-transcribe`.

## Other settings

- Apple engine language: `defaults write com.murshid.cue speechLocale en-GB` (default `en-US`).
- **Play a sound on advance** plays a short Tink. Off by default.
- **Show notch panel** hides or shows the black bar. Beside the notch it covers a little of the
  menu bar; during a full-screen slideshow the menu bar is hidden, so it covers nothing.

## Files

- `Sources/CueCore`: script model and cue matcher (no Apple-only frameworks, unit tested).
- `Sources/MurshidCue`: the app (menu bar, notch panel, speech engines, slide sender).
- `Tests/CueCoreTests`: XCTest unit tests for the matcher.
- `Support/build-app.sh`: builds, signs ad hoc and zips the app.
- `Support/Info.plist`: bundle settings and permission texts.
- `Support/embed_script.py`: regenerates `Sources/MurshidCue/EmbeddedScript.swift`.
- `Support/matcher_sim.py`: Python mirror of the matcher plus the pitch simulation.
