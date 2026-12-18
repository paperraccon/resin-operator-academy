# Resin Operator Academy — Reactor Hall

A browser-based 3D training prototype built with Three.js and Vite, with a Windows desktop installer powered by Electron.

## Install on Windows

1. Open the repository's **Actions** tab on GitHub.
2. Select the latest successful **Build Windows installer** run.
3. In **Artifacts**, download `Resin-Operator-Academy-Windows-Installer`.
4. Extract the downloaded ZIP and run the `.exe` installer.
5. Launch **Resin Operator Academy** from the desktop shortcut or Start menu.

The installer is currently built for 64-bit Windows. The first build starts automatically after changes reach the `main` branch. It can also be started manually from the Actions tab with **Run workflow**.

## Run in a browser for development

Requirements: Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Build the Windows installer locally

On a Windows computer:

```bash
npm install
npm run build:win
```

The installer will be created in the `release` folder.

## Controls

- Click **ВОЙТИ В ЦЕХ** to enter.
- WASD — walk.
- Mouse — look around.
- E — inspect the highlighted equipment.
- Shift — move faster.
- Esc — release mouse pointer.
- Use the top-right graphics toggle to disable shadows and lower render resolution.

## Included

- Reactor vessels R-101 and R-102.
- Storage tanks V-201 and V-202.
- Pump units P-301 and P-302.
- Pipe runs, valves, gauges, service platform, stairs and safety rails.
- Industrial hall frame, lighting and local control cabinets.
- Equipment inspection cards.

## Important

This is an illustrative training scene. Equipment dimensions, process values, labels and arrangement are not validated plant data and must not be used as real operating instructions.
