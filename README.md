# Resin Operator Academy — Reactor Hall

First browser-based 3D scene prototype. Built with Three.js and Vite.

## Run locally

Requirements: Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Controls

- Click **ВОЙТИ В ЦЕХ** to enter.
- WASD — walk.
- Mouse — look around.
- E — inspect the highlighted equipment.
- Shift — move faster.
- Esc — release mouse pointer.
- Use the top-right graphics toggle to disable shadows and lower pixel ratio.

## Included

- Reactor vessels R-101 and R-102.
- Storage tanks V-201 and V-202.
- Pump units P-301 and P-302.
- Pipe runs, valves, gauges, service platform, stairs and safety rails.
- Industrial hall frame, lighting and local control cabinets.
- Equipment inspection cards.

## Performance

The scene uses procedural geometry and shared materials rather than large downloaded models. Antialiasing is disabled, device pixel ratio is capped, and shadow-map resolution is limited. The low graphics mode disables shadows and reduces render resolution.

## Important

This is an illustrative training scene. Equipment dimensions, process values, labels and arrangement are not validated plant data and must not be used as real operating instructions.