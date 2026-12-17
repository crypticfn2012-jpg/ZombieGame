# FORGE — Creation Lab

FORGE is a browser-first sandbox creation platform. It replaces the former ZombieGame experience with a modular world editor foundation.

## Current working foundation
- Three.js 3D viewport with orbit/pan/zoom camera, lighting, shadows and grid.
- Place starter geometry and props: cubes, spheres, cylinders, ramps, trees, beacons and a buggy.
- Select objects and manipulate them with move, rotate and scale gizmos.
- Object hierarchy and editable name, colour, transform, collision and gravity properties.
- Duplicate/delete, undo/redo, grid snapping and a first-pass gravity simulation.
- Save projects locally, reopen the last project, export/import validated project JSON.
- Starter templates and local publish library with metadata and a playable editor entry point.
- Modular project schema/store and editor engine; multiplayer remains a documented future integration point, with no backend deployed.

## Run locally
Node.js 20.19+ or 22.12+ recommended.

```bash
npm install
npm run dev
```

## Verify
```bash
npm test
npm run build
npm run preview
```

## Project layout
- `src/main.js` — platform shell and UI wiring
- `src/forge/editor.js` — Three.js editor, transform controls and simulation
- `src/forge/projects.js` — versioned project data validation, local persistence and starter templates
- `src/style.css` — responsive visual system
- `.github/workflows/deploy.yml` — Pages build and deploy

## Current scope and honest limitations
The current build is a single-device creation tool. Local publishing stores project metadata and playable project data in that browser's local storage; it does not yet host creations for other users. Authentication, cloud saves, public discovery APIs, moderation, user profiles, friends, and multiplayer servers require a backend and are not represented as completed. User scripts are not executed in this build; a future scripting system must run in a restricted worker/sandbox with capability-limited APIs. Imported assets are currently project JSON only; model/texture import is a later stage. The gravity preview is intentionally lightweight and is not a full rigid-body solver.

The GitHub Pages workflow retains the existing build/test/deploy sequence. No multiplayer service is provisioned or deployed.
