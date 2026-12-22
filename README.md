# GTA Trilogy Launcher

A lightweight Tauri v2 launcher with a React/Vite interface for the three
Definitive Edition games. The launcher expects to be placed beside the game
folders and exits as soon as the selected game process starts.

## Artwork

The three panels use the included images in `src/assets/backgrounds/`:
`GTAIII.jpg`, `GTAVC.jpg`, and `GTASA.jpg`. Vite bundles them into the
launcher during the production build. `cover_gtatt.png` is an additional
trilogy cover image and is not used as a game-panel background.

## Development

Install Node.js, Rust, and the Windows Tauri prerequisites (including the
Microsoft C++ Build Tools and WebView2 Runtime), then run:

```powershell
npm install
npm run tauri dev
```

The frontend can also be checked without Rust using `npm run build`.

## Build and install

From the project root, run:

```powershell
npm run tauri build
```

The Windows launcher executable is built at
`src-tauri/target/release/gta-launcher.exe`. Copy it to the root folder beside
the three game directories. Tauri embeds the frontend in the executable; the
target PC still needs the WebView2 Runtime.

Expected game executable paths, relative to the launcher:

```text
GTA III - Definitive Edition\Gameface\Binaries\Win64\LibertyCity.exe
GTA Vice City - Definitive Edition\Gameface\Binaries\Win64\ViceCity.exe
GTA San Andreas - Definitive Edition\Gameface\Binaries\Win64\SanAndreas.exe
```
