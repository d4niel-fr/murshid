#!/bin/bash
# Builds dist/Murshid Cue.app for Apple silicon and Intel Macs.
set -euo pipefail
cd "$(dirname "$0")"
swift build -c release --arch arm64 --arch x86_64
app="dist/Murshid Cue.app"
rm -rf dist
mkdir -p "$app/Contents/MacOS"
cp "$(swift build -c release --arch arm64 --arch x86_64 --show-bin-path)/MurshidCue" "$app/Contents/MacOS/"
cp Support/Info.plist "$app/Contents/"
# Pass a script file to pack it inside the app: ./build.sh my-script.txt
if [ $# -gt 0 ]; then mkdir -p "$app/Contents/Resources" && cp "$1" "$app/Contents/Resources/script.txt"; fi
codesign --force --sign - "$app"
ditto -c -k --keepParent "$app" dist/Murshid-Cue.zip
