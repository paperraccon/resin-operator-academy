# Resin Operator Academy — Reactor Hall

A browser-based 3D training simulator built with Three.js and Vite, with a Windows desktop installer powered by Electron.

## Play in a browser

Open the production web version:

https://resin-operator-academy-web-production.up.railway.app

Create an account or sign in to save your personal progress. The browser version and Windows app use the same online accounts and game services.

## Install on Windows

1. Open the project's [GitHub Releases](https://github.com/paperraccon/resin-operator-academy/releases).
2. Download the latest file named `Resin.Operator.Academy.Setup.*.exe`.
3. Run the installer and follow the instructions.
4. Launch **Resin Operator Academy** from the desktop shortcut or Start menu.

The installer is currently built for 64-bit Windows.

### Automatic updates

The installed Windows application checks GitHub Releases for a newer stable version when it starts. If an update is available, it downloads in the background and asks whether to restart and install it. If you choose **Later**, the update is installed when you next close the application.

A new version must first be packaged and published as a GitHub Release, including the installer and updater metadata files. Updating the web version on Railway does not by itself update the Windows application.

## Run in a browser for development

Requirements: Node.js 22.13 or newer.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Build the Windows installer locally

On a Windows computer with Node.js 22.13 or newer:

```bash
npm install
npm run build:win
```

The installer will be created in the `release` folder. Publishing a new Windows version also requires creating a GitHub Release and uploading the generated installer and updater metadata.

## Controls

- Click **ВОЙТИ В ЦЕХ** to enter.
- WASD — walk.
- Mouse — look around.
- E — inspect the highlighted equipment.
- Shift — move faster.
- Esc — release mouse pointer.
- On touch devices, use the on-screen movement and look controls.

## Included

- Reactor vessels R-101 and R-102.
- Storage tanks V-201 and V-202.
- Pump units P-301 and P-302.
- Pipe runs, valves, gauges, service platform, stairs and safety rails.
- Industrial hall frame, lighting and local control cabinets.
- Equipment inspection cards.
- Account-based progress saving and online multiplayer.

## Important

This is an illustrative training scene. Equipment dimensions, process values, labels and arrangement are not validated plant data and must not be used as real operating instructions.
