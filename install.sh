#!/bin/bash
# Installs Driftglass (the app and the screen saver) on this Mac by building it here.
#   bash install.sh              install, or update an earlier copy
#   bash install.sh --uninstall  take it off again
# Everything goes in your own user folder: no password is needed, and nothing is downloaded except
# Apple's Command Line Tools, by Apple's own installer, if this Mac does not have them.
set -euo pipefail
cd "$(dirname "$0")"

say() { printf '\n%s\n' "$*"; }
stop() { printf '\n%s\n' "$*" >&2; exit 1; }

SAVER="$HOME/Library/Screen Savers/Driftglass.saver"
APP="$HOME/Applications/Driftglass.app"

[ "$(uname)" = "Darwin" ] || stop "Driftglass installs on a Mac. On anything else, open web/index.html in a browser."
[ "$(id -u)" -ne 0 ] || stop "Please run this without sudo. It does not need your password."

if [ "${1:-}" = "--uninstall" ]; then
  rm -rf "$SAVER" "$APP"
  defaults delete local.driftglass.app >/dev/null 2>&1 || true
  say "Driftglass is off this Mac. If it was your screen saver, pick another one in System Settings."
  exit 0
fi
[ -z "${1:-}" ] || stop "Use: bash install.sh   or: bash install.sh --uninstall"
[ -f build.sh ] && [ -d mac ] && [ -f web/index.html ] || stop "Some files are missing. Unzip the whole Driftglass folder first, then try again."

# xcode-select -p is asked first because running a missing compiler makes macOS open its own dialog.
tools() { xcode-select -p >/dev/null 2>&1 && xcrun --find clang >/dev/null 2>&1; }
if ! tools; then
  say "This Mac needs Apple's free Command Line Tools first."
  echo "A window from Apple should open now: click Install, agree, and leave this window open."
  echo "The download is large, so it can take a while. This carries on by itself when it is done."
  echo "(To give up, press Control-C. You can run this again later.)"
  xcode-select --install >/dev/null 2>&1 || true
  waited=0
  until tools; do
    [ "$waited" -lt 7200 ] || stop "Still no Command Line Tools after two hours. When Apple's installer has finished, run this again."
    sleep "${DRIFTGLASS_WAIT:-10}"; waited=$((waited + 10))
    [ $((waited % 60)) -ne 0 ] || printf '.'
  done
  say "Apple's tools are ready."
fi

say "Building Driftglass on this Mac..."
LOG="$(mktemp)"; trap 'rm -f "$LOG"' EXIT
if ! bash build.sh --install >"$LOG" 2>&1; then
  tail -25 "$LOG" >&2
  if grep -qi "license" "$LOG"; then stop "Apple's Xcode licence has not been accepted on this Mac. Open Xcode once and agree to it, then run this again."; fi
  stop "The build did not work, and nothing more was done. Please send the lines above to whoever gave you Driftglass."
fi
[ -d "$SAVER" ] && [ -d "$APP" ] || stop "The build finished, but Driftglass is not where it should be. Please tell whoever gave it to you."

say "Driftglass is installed."
echo "  Screen saver: in System Settings, search for Screen Saver and pick Driftglass. It may be near the bottom, under Other."
echo "  App:          open Driftglass from the Applications folder in your home folder. Esc quits it."
echo "  Your place:   it starts at Carmel River Beach, California. Type your ZIP or city in its settings."
open "x-apple.systempreferences:com.apple.ScreenSaver-Settings.extension" >/dev/null 2>&1 || open -b com.apple.systempreferences >/dev/null 2>&1 || true
