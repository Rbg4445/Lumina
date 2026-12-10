#!/bin/bash
# Exit on error
set -e

# Change directory to script location
cd "$(dirname "$0")"

echo "=== 1. Installing dependencies ==="
npm install

echo "=== 2. Building Vite assets ==="
npm run build

echo "=== 3. Building Electron packages for Linux (AppImage & Pacman) ==="
npx electron-builder --linux pacman AppImage

echo "=== Done! Packages built in dist-electron/ ==="
