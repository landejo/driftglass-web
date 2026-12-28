#!/bin/bash
# Builds Driftglass.saver and Driftglass.app on macOS.
# Needs Apple's Command Line Tools (xcode-select --install). No Xcode project.
#   ./build.sh            build into ./build
#   ./build.sh --install  also copy the saver to ~/Library/Screen Savers and the app to ~/Applications
set -euo pipefail
cd "$(dirname "$0")"

[ "$(uname)" = "Darwin" ] || { echo "Run this on macOS."; exit 1; }
[ "$(id -u)" -ne 0 ] || { echo "Run this as yourself, not with sudo."; exit 1; }
xcrun --find clang >/dev/null 2>&1 || { echo "Command Line Tools missing. Run: xcode-select --install"; exit 1; }

OUT=build
ARCH="-arch arm64 -arch x86_64"
FLAGS="-fobjc-arc -O2 -mmacosx-version-min=11.0 $ARCH"
rm -rf "$OUT"

SAVER="$OUT/Driftglass.saver/Contents"
mkdir -p "$SAVER/MacOS" "$SAVER/Resources"
xcrun clang $FLAGS -bundle -framework Cocoa -framework ScreenSaver -framework WebKit \
  mac/DriftglassView.m -o "$SAVER/MacOS/Driftglass"
cp mac/Saver-Info.plist "$SAVER/Info.plist"
cp web/index.html "$SAVER/Resources/"
xattr -cr "$OUT/Driftglass.saver" 2>/dev/null || true      # a downloaded source tree must not pass its quarantine flag on
codesign --force --sign - "$OUT/Driftglass.saver"

APP="$OUT/Driftglass.app/Contents"
mkdir -p "$APP/MacOS" "$APP/Resources"
xcrun clang $FLAGS -framework Cocoa -framework WebKit mac/App.m -o "$APP/MacOS/Driftglass"
cp mac/App-Info.plist "$APP/Info.plist"
cp web/index.html "$APP/Resources/"
xattr -cr "$OUT/Driftglass.app" 2>/dev/null || true
codesign --force --sign - "$OUT/Driftglass.app"

echo "Built $OUT/Driftglass.saver and $OUT/Driftglass.app"

if [ "${1:-}" = "--install" ]; then
  mkdir -p "$HOME/Library/Screen Savers" "$HOME/Applications"
  rm -rf "$HOME/Library/Screen Savers/Driftglass.saver" "$HOME/Applications/Driftglass.app"
  cp -R "$OUT/Driftglass.saver" "$HOME/Library/Screen Savers/"
  cp -R "$OUT/Driftglass.app" "$HOME/Applications/"
  killall legacyScreenSaver 2>/dev/null || true
  echo "If System Settings or Driftglass.app was open, quit and reopen it to load the new build."
  echo "Installed. Pick Driftglass in System Settings > Screen Saver, or run: open ~/Applications/Driftglass.app"
fi
