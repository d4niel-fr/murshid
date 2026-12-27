# Murshid Cue

A small Mac app that sits in the notch, shows the presentation script, and changes the slides as the words are said.

It reads the script from the speaker notes of the presentation open in Keynote or PowerPoint. It listens to the microphone and to the Mac's own sound, so it also follows the other person on a video call. Speech is turned into text by macOS, on the Mac itself when the English model is installed. There is no API key.

Needs macOS 13 or later. Build it on a Mac with Xcode installed:

```bash
./build.sh
```

To pack a script inside the app, pass the file: `./build.sh my-script.txt`. Start each slide with `# 1`, `# 2` and so on, then write `NAME: words` for each turn. Without one, the app reads the speaker notes.

The matching logic is in `Sources/CueCore` and its tests run with `swift test`.
