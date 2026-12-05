# SlowTime Fighter v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Playable browser game: 3 enemy waves with mixed weapons, then a boss duel, with slow time, dash, weapon pickup and one-hit death.

**Architecture:** Vite serves one page. `src/logic.js` holds pure game rules (no Three.js), unit tested with `node --test`. `src/entities.js` builds low-poly meshes and per-frame behavior. `src/main.js` owns the loop, input, stages and HUD. Slow-mo = world delta multiplied by `timeScale`; player uses real delta.

**Tech Stack:** three (latest 0.x), vite (latest), Node built-in test runner. No other dependencies.

**Spec:** `docs/superpowers/specs/2026-12-03-slowtime-fighter-design.md`

## Global Constraints
- Controls: WASD move, mouse click attack, Shift dash, Space hold slow time, E pick up, R restart.
- Slow time: meter 3 s, refill about 6 s, world speed x0.25.
- Waves: 5, 10, 15 enemies. Wave 1 sword; wave 2 sword+spear; wave 3 sword+spear+bow.
- Boss: 5 HP, windup about 0.6 s with red flash, damage only during recovery.
- Player dies to any single enemy weapon, arrow or boss lunge contact.
- Desktop keyboard + mouse only. No sound, no models, no physics engine.
- `vite.config.js` sets `base: './'` so it works on GitHub Pages.

## Review Focus
- Holding Space with an empty meter must not slow time; meter must not go below 0 or above max. (Task 1 test)
- Dash must not move the player outside the arena. (Task 1 `clampToArena` test)
- Pressing E with no weapon in range does nothing; with two in range, nearest is taken. (Task 1 `nearestPickup` test)
- Browser tab hidden then shown must not produce a huge delta that teleports enemies. (Task 2: clamp delta to 0.05 s)
- Restart (R) must remove all old enemies, arrows and dropped weapons. (Task 4 check)

---

### Task 1: Project setup + pure game rules

**Files:**
- Create: `package.json`, `vite.config.js`, `.gitignore` (`node_modules`, `dist`), `src/logic.js`, `test/logic.test.js`

**Interfaces — Produces (all in `src/logic.js`):**
- `WEAPONS = { sword:{reach:1.6, arc:Math.PI*0.6, cooldown:0.35}, spear:{reach:2.8, arc:Math.PI*0.15, cooldown:0.6}, bow:{reach:Infinity, arc:0, cooldown:0.9, arrowSpeed:14} }`
- `updateMeter(meter, wantSlow, dt) -> {meter, slow}`; max 3, drain 1/s, refill 0.5/s; `slow` false when meter is 0.
- `inArc(ax, az, facing, bx, bz, reach, arc) -> boolean` (facing in radians, y-up world, XZ plane).
- `waveEnemies(waveIndex) -> string[]` returns weapon names; 0 → 5 swords; 1 → 10 mixing sword/spear; 2 → 15 mixing sword/spear/bow. Deterministic (cycle the list).
- `clampToArena(x, z, radius) -> {x, z}`; arena is a circle of radius 20.
- `nearestPickup(x, z, items, range) -> item|null`; items are `{x, z, ...}`; range 1.5.

- [ ] **Step 1:** `npm init -y`, `npm i three`, `npm i -D vite`. Scripts: `"dev":"vite"`, `"build":"vite build"`, `"test":"node --test"`, `"type":"module"`.
- [ ] **Step 2: Write failing tests** in `test/logic.test.js`:
  - `updateMeter(3, true, 1)` → `{meter:2, slow:true}`; `updateMeter(0, true, 1)` → `slow:false, meter:0`; `updateMeter(2.9, false, 1)` → `meter:3`.
  - `inArc(0,0,0, 0,1.5, 1.6, Math.PI*0.6)` true when facing +z (define facing 0 = +z); target behind → false; target at 2 → false.
  - `waveEnemies(0)` length 5, all `'sword'`; `waveEnemies(2)` length 15 and includes `'bow'`; `waveEnemies(1)` has no `'bow'`.
  - `clampToArena(30,0,20)` → `{x:20,z:0}`; inside point unchanged.
  - `nearestPickup(0,0,[],1.5)` → null; two items at 1 and 0.5 → the 0.5 one; item at 2 → null.
- [ ] **Step 3:** `npm test` → FAIL (module missing).
- [ ] **Step 4:** Implement `src/logic.js`.
- [ ] **Step 5:** `npm test` → all PASS.
- [ ] **Step 6:** Commit `feat: project setup and game rules`.

### Task 2: Scene, player, dash, slow time

**Files:** Create `index.html`, `src/main.js`, `src/entities.js`

**Interfaces:**
- Consumes: `updateMeter`, `clampToArena`, `WEAPONS`.
- Produces (`src/entities.js`): `makePlayer(scene) -> {mesh, weapon:'sword', facing, dashTime, cooldown}`; `makeWeaponMesh(name) -> THREE.Mesh` (sword thin box, spear long cylinder, bow torus half).
- Produces (`src/main.js`): `state = {stage:'start'|'waves'|'boss'|'dead'|'won', wave, timeScale, meter, enemies:[], arrows:[], drops:[]}`; `resetGame()`.

- [ ] **Step 1:** `index.html` with full-screen canvas, HUD div (meter bar, wave text, center message), `<script type="module" src="/src/main.js">`.
- [ ] **Step 2:** Scene: flat-shaded ground disc radius 20, hemisphere + directional light, camera angled top-down following player. Player = blue low-poly capsule-ish (cone + icosahedron head, `flatShading:true`).
- [ ] **Step 3:** Loop: `dt = Math.min(clock.getDelta(), 0.05)`; world uses `dt*timeScale`, player uses `dt`. WASD move (speed 7), face mouse (raycast to ground plane). Shift dash: 0.15 s at speed 25, cooldown 0.8 s. Space → `updateMeter`; `timeScale = slow ? 0.25 : 1`; blue overlay opacity follows `slow`. Meter bar width = meter/3.
- [ ] **Step 4: Verify:** `npm run dev`, then a Playwright script (scratchpad) loads the page, holds W and Space, screenshots. Expected: player moved, blue tint visible, meter bar shrinking, no console errors.
- [ ] **Step 5:** Commit `feat: scene, player movement, dash, slow time`.

### Task 3: Enemies, waves, weapons, arrows, pickup

**Files:** Modify `src/entities.js`, `src/main.js`

**Interfaces:**
- Consumes: `waveEnemies`, `inArc`, `nearestPickup`, `WEAPONS`.
- Produces: `makeEnemy(scene, weaponName, x, z) -> {mesh, weapon, cooldown, alive}`; `makeArrow(scene, x, z, dir, fromPlayer) -> {mesh, vx, vz, fromPlayer}`.

- [ ] **Step 1:** Spawn wave enemies on arena edge (red). Sword/spear enemies walk to player (speed 3); attack when within their weapon reach: kill player if `inArc` from enemy facing. Bow enemies hold 8–12 units away and shoot arrows on cooldown.
- [ ] **Step 2:** Player click: melee weapon kills every enemy `inArc`; bow fires player arrow. Arrows move in world time, despawn outside arena; enemy arrow within 0.5 of player kills; player arrow within 0.6 of enemy kills it.
- [ ] **Step 3:** Enemy death leaves its weapon mesh as a drop at its spot. E → `nearestPickup`; swap: player takes it, old weapon dropped at player position.
- [ ] **Step 4:** All enemies dead → next wave after 2 s; after wave 3 → `stage='boss'`. Death → `stage='dead'`, message "You died — press R".
- [ ] **Step 5: Verify:** Playwright: start, wait, screenshot showing red enemies with weapons; force `window.__state` (expose state for testing) to wave 3 and screenshot bows and arrows. No console errors.
- [ ] **Step 6:** Commit `feat: enemy waves, weapons, arrows and pickup`.

### Task 4: Boss stage, screens, restart

**Files:** Modify `src/entities.js`, `src/main.js`

**Interfaces:** Produces `makeBoss(scene) -> {mesh, hp:5, phase:'chase'|'windup'|'lunge'|'recover', t}`.

- [ ] **Step 1:** Boss: big dark-red mesh. Cycle chase (until within 6) → windup 0.6 s (material emissive red flash) → lunge (speed 22 for 0.35 s; contact within 1.5 kills player) → recover 1.0 s. Player hits (melee `inArc` or arrow) only count in recover, once per recover phase.
- [ ] **Step 2:** HUD shows boss HP. HP 0 → `stage='won'`, "You win — press R".
- [ ] **Step 3:** Start screen "Click to start". R from dead/won → `resetGame()` removes all enemy, arrow, drop and boss meshes from scene and resets player to sword at center.
- [ ] **Step 4: Verify:** Playwright: set state to boss, screenshot windup flash; die, press R, assert `__state.enemies.length` is the wave-1 count (5) and `drops.length === 0`.
- [ ] **Step 5:** Commit `feat: boss duel, win/lose screens, restart`.

### Task 5: Publish to GitHub Pages

**Files:** Create `.github/workflows/pages.yml`; Modify `README.md`

- [ ] **Step 1:** Workflow on push to `main`: checkout, setup-node 20, `npm ci`, `npm test`, `npm run build`, upload `dist` with `actions/upload-pages-artifact`, deploy with `actions/deploy-pages`.
- [ ] **Step 2:** README: one-line pitch, controls list, play link `https://aekkapoomc-creator.github.io/Project-SlowTime-Fighter/`, `npm i && npm run dev`.
- [ ] **Step 3: Verify:** `npm test && npm run build` succeeds locally.
- [ ] **Step 4:** Commit `chore: publish to GitHub Pages`. User enables Pages (Settings → Pages → Source: GitHub Actions) after merge to `main`.
