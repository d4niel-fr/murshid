#!/bin/bash
# Builds build/MurshidCue.app (ad-hoc signed) and build/MurshidCue.zip.
# Run on a Mac with Xcode or the Swift toolchain:  tools/murshid-cue/Support/build-app.sh
set -euo pipefail

cd "$(dirname "$0")/.."
ROOT="$(pwd)"
BUILD="$ROOT/build"
APP="$BUILD/MurshidCue.app"

echo "== Building release (universal: arm64 + x86_64)"
if swift build -c release --arch arm64 --arch x86_64; then
  BIN_DIR="$(swift build -c release --arch arm64 --arch x86_64 --show-bin-path)"
else
  echo "== Universal build failed, building for this Mac's architecture only"
  swift build -c release
  BIN_DIR="$(swift build -c release --show-bin-path)"
fi

if [ ! -x "$BIN_DIR/MurshidCue" ]; then
  echo "error: no executable at $BIN_DIR/MurshidCue" >&2
  exit 1
fi

echo "== Assembling $APP"
rm -rf "$APP" "$BUILD/MurshidCue.zip"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp "$BIN_DIR/MurshidCue" "$APP/Contents/MacOS/MurshidCue"
chmod +x "$APP/Contents/MacOS/MurshidCue"
cp "$ROOT/Support/Info.plist" "$APP/Contents/Info.plist"
cp "$ROOT/script.json" "$APP/Contents/Resources/script.json"
printf 'APPL????' > "$APP/Contents/PkgInfo"

echo "== Signing (ad-hoc)"
codesign --force --deep --sign - "$APP"
codesign --verify --verbose=2 "$APP"
lipo -info "$APP/Contents/MacOS/MurshidCue" || true

echo "== Zipping"
(cd "$BUILD" && ditto -c -k --keepParent "MurshidCue.app" "MurshidCue.zip")
echo "Built $BUILD/MurshidCue.zip"
