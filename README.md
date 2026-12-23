# Vector Lander

A single-stage booster drops toward a mountain landing pad. You start 120 m up and 84 m left of center, tilted 15° and falling at 18 m/s. Try to land by hand, then let the autopilot fly the same approach in changing wind.

## Run locally

Use Node.js 22.13+ or 24, pnpm 11, and a WebGL 2 browser. From the repository root, run

```sh
pnpm install
pnpm dev
```

Open the local URL printed by Vite, usually [http://localhost:5173](http://localhost:5173). The game runs in the browser. It needs no keys, account, or external services. Fonts and dependencies are bundled locally.

## Try a landing

1. Select **Start flight** for manual control. For a first attempt, pulse thrust to slow your fall. Tilt left and thrust to brake your rightward drift. Bring the vehicle upright before touchdown.
2. Select **Autopilot** during descent to hand over control. You can also select it directly from the ready screen or after a crash for a fresh automated attempt. Any steering or thrust input takes back manual control.
3. Open **Flight data** to see altitude and total speed over time. Opening the report pauses an active run. Resetting keeps the most recent completed flight available until the next attempt begins.

| Action | Keys |
| --- | --- |
| Hold for full thrust | ↑, W or Space |
| Rotate left / right | ← / → or A / D |
| Toggle autopilot | F |
| Pause / resume | P |
| Reset with fresh wind | R |

The on-screen arrows also support touch. The speaker toggles synthesized sound. Use the **?** button for a quick reference.

**Safe landing limits** are 13 m from center, 3 m/s vertically, 2 m/s horizontally and 8° from upright. All four checks must pass. The arrow beside **To center** points toward the pad. Orange readings below 10 m indicate a speed or tilt outside the limits.

## How it works

- **Physics** lives in [src/physics.js](src/physics.js). Every 1/120 second, we integrate velocity from acceleration, then position from velocity. A frame accumulator runs as many fixed steps as needed. The game pauses on focus loss and caps catch-up at 250 ms per frame.
- **Thrust** peaks at 30,000 N. The booster starts with 600 kg of fuel and 1,400 kg of dry mass. At full throttle it burns 48 kg/s. As the vehicle gets lighter, the same thrust produces more acceleration. The angle splits that acceleration between vertical lift and sideways motion. Local gravity is 4.2 m/s².
- **Wind** combines a random bias and two periodic gusts. Drag depends on the difference between wind and horizontal velocity. Each reset picks a new profile. Tests can pass a seed to reproduce it.
- **Autopilot** reads the same state as the manual instruments. It reserves altitude for sideways braking and uses the remaining height to set a target descent speed. It steers toward the center, reducing the desired horizontal speed as the pad approaches. It compensates for wind, changing mass and the lift lost when tilted. Near the ground it limits tilt so the feet can settle level. A late handoff with too little altitude or fuel can still crash.
- **Flight data** samples at 10 Hz and at impact. Total speed includes both horizontal and vertical motion. The final readings show the velocities immediately before stopping.
- **Rendering** uses Three.js for the vehicle, platform and effects. [src/landscape.js](src/landscape.js) generates the sky and terrain once per viewport size. The simulation uses a side-on plane and a flat contact surface. Vehicle size and horizontal distances are exaggerated for readability.

## Checks and production build

```sh
pnpm test
pnpm build
pnpm preview
```

The physics suite checks automatic landings and takeover after 2.5 seconds of free fall across 101 wind profiles, plus fuel depletion, impacts and boundary conditions. The production build goes into `dist/`.

After building, run `node test/browser.mjs` for the optional browser checks. They use installed Microsoft Edge by default. Set `BROWSER_CHANNEL=chrome` to use installed Chrome. The test saves local screenshots in the ignored `.qa/` folder.

## What we'd build next

1. Replace the placeholder in [makeBooster](src/models.js) with an original Falcon 9–inspired GLB, animated grid fins and folding legs. The current model faces up along Y, stands 78 scene units tall, and has feet at Y = 0 and the engine at Y = 4. Keeping those attachment points preserves the exhaust and camera framing.
2. Add individual leg contacts, engine spool-up time and a minimum throttle to make the final burn more demanding.
3. Add a replay mode that uses the same wind seed for a side-by-side comparison of manual and automatic flights.
