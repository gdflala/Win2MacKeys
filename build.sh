#!/bin/zsh
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
APP_PATH="$ROOT_DIR/Win2MacKeys.app"
PLIST_PATH="$APP_PATH/Contents/Info.plist"

rm -rf "$APP_PATH"

echo "Compiling JXA stay-open applet..."
osacompile -s -l JavaScript -o "$APP_PATH" "$ROOT_DIR/src/main.js"

echo "Bundling UI and shortcuts database..."
cp "$ROOT_DIR/src/ui.html" "$APP_PATH/Contents/Resources/ui.html"
cp "$ROOT_DIR/src/shortcuts.json" "$APP_PATH/Contents/Resources/shortcuts.json"

echo "Configuring Info.plist..."
plutil -replace CFBundleIdentifier -string "com.win2mac.keys" "$PLIST_PATH"
plutil -replace CFBundleName -string "Win2MacKeys" "$PLIST_PATH"
plutil -replace CFBundleDisplayName -string "Win2Mac 快捷键" "$PLIST_PATH"
plutil -replace LSUIElement -bool true "$PLIST_PATH"
plutil -replace OSAAppletShowStartupScreen -bool false "$PLIST_PATH"
plutil -replace OSAAppletStayOpen -bool true "$PLIST_PATH"

echo "Signing app bundle (ad-hoc)..."
codesign --force --deep --sign - "$APP_PATH"

echo "Resetting stale Accessibility TCC entry (if any)..."
tccutil reset Accessibility com.win2mac.keys >/dev/null 2>&1 || true

echo "Built: $APP_PATH"
