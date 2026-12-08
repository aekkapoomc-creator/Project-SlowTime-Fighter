# SlowTime Fighter v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn v1 into a first-person gladiator fighter with animated human models, throw-and-punch combat, waves of 2/3/5 and kill-refilled slow time.

**Architecture:** Keep pure rules in `src/logic.js` (Node-tested). Three.js code splits by responsibility: `assets.js` (load + clone animated model), `fighter.js` (an animated gladiator: model, gear, animation states), `arena.js` (environment), `fp.js` (first-person camera, pointer lock, hands/weapon view), `main.js` (loop, input, waves, boss, HUD). World time = real dt × timeScale; the player always uses real dt.

**Tech Stack:** three (installed), three/addons `GLTFLoader` + `SkeletonUtils`, vite, node --test. No new npm dependencies.

**Spec:** `docs/superpowers/specs/2026-12-07-slowtime-fighter-v2-design.md`

## Global Constraints
- Controls: WASD move, mouse look (pointer lock; Esc releases), click attack/punch, Q throw, E pick up, Shift dash, Space hold slow time, R restart.
- Slow time: meter max 3 s, drain 1/s, world x0.25, passive refill 0.25/s, +1 s per kill (capped at 3).
- Waves: [gladius, spear], [gladius, trident, bow], [gladius, spear, trident, bow, bow]; then boss (5 hits, hurt only in recovery).
- Punch: first punch disarms + knocks back, second kills. Enemy punch kills the player.
- Every enemy attack has a visible windup before it can hit.
- Character source: Quaternius Universal Animation Library (CC0, glTF), its included humanoid. Credit Quaternius in README.
- Total files under `public/models/` ≤ 15 MB. Desktop only. No sound.
- Keep `window.__state` and `window.__jump(i)` test hooks.

## Review Focus
- Throwing with empty hands does nothing (no error, no phantom projectile). (Task 2 test: `throwable(null) === false`)
- Thrown weapon that hits nothing lands inside the arena and is pickable. (Task 3 browser check)
- Disarmed enemy whose weapon fell outside reach still attacks (punches) instead of freezing. (Task 4 browser check)
- Pointer lock lost (Esc) mid-fight: game keeps running without errors; click re-locks without also attacking. (Task 3 browser check)
- Restart clears thrown weapons in flight, ragdolls/corpses and drops. (Task 5 browser check)

---

### Task 1: Character asset intake

**Files:** Create `public/models/gladiator.glb` (or `.gltf` + bin), `scripts/list-clips.mjs`, `docs/assets.md` (clip mapping + license note).

**Interfaces — Produces:** `public/models/gladiator.glb` and in `docs/assets.md` a table mapping game actions → clip names: `idle, walk, run, attack_light, attack_heavy, punch, throw, bow_draw, hit, death`.

- [ ] **Step 1 (user):** Download "Universal Animation Library [Standard].zip" from https://quaternius.itch.io/universal-animation-library ("No thanks, just take me to the downloads"), upload it to the repo on branch `v2` into folder `incoming/` via GitHub web (Add file → Upload files).
- [ ] **Step 2:** Pull, unzip into the scratchpad (never run anything from it), locate the glTF humanoid that carries the animations.
- [ ] **Step 3:** `scripts/list-clips.mjs <file>` prints every animation name and duration using a plain JSON parse of the glTF/GLB (no Three.js needed). Run it. Expected: a list of 100+ clips.
- [ ] **Step 4:** Pick clips for the 10 actions; where no exact clip exists, choose the closest and note it. Copy only the model into `public/models/`; if > 15 MB, strip unused animations with a short Node script (`@gltf-transform` is NOT allowed as a new dep; do it with a one-off scratchpad script or by deleting animation entries in JSON for `.gltf`).
- [ ] **Step 5:** Delete `incoming/`, commit model + `docs/assets.md` + script. Commit `chore: add gladiator character asset`.

### Task 2: Rules update (TDD)

**Files:** Modify `src/logic.js`, `test/logic.test.js`.

**Interfaces — Produces (`src/logic.js`):**
- `WEAPONS = { gladius:{reach:1.8, arc:1.9, cooldown:0.35}, spear:{reach:3.0, arc:0.5, cooldown:0.6}, trident:{reach:2.8, arc:1.1, cooldown:0.7}, bow:{reach:Infinity, arc:0, cooldown:0.9, arrowSpeed:18}, fists:{reach:1.2, arc:1.4, cooldown:0.3} }`; `THROW_SPEED = 20`.
- `updateMeter(meter, wantSlow, dt)` unchanged signature, passive refill now 0.25/s.
- `addKillTime(meter) -> number` (+1, max 3).
- `waveEnemies(i) -> string[]` per Global Constraints.
- `throwable(weapon) -> boolean` (false for `null`/`'fists'`).
- `punchResult(enemy) -> 'disarm' | 'kill'`: `'disarm'` if enemy holds a weapon (not fists) and has not been punched yet, else `'kill'`.
- `inArc`, `clampToArena`, `nearestPickup` unchanged.

- [ ] **Step 1: Failing tests:** `addKillTime(2.5) === 3`, `addKillTime(1) === 2`; `updateMeter(0, false, 4).meter === 1`; `waveEnemies(0)` deep-equals `['gladius','spear']`, `waveEnemies(1)` `['gladius','trident','bow']`, `waveEnemies(2)` `['gladius','spear','trident','bow','bow']`; `throwable(null) === false`, `throwable('fists') === false`, `throwable('trident') === true`; `punchResult({weapon:'spear', punched:false}) === 'disarm'`, `punchResult({weapon:'fists', punched:false}) === 'kill'`, `punchResult({weapon:'spear', punched:true}) === 'kill'`. Update v1 tests that reference `sword`.
- [ ] **Step 2:** `npm test` → new tests FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → all PASS.
- [ ] **Step 5:** Commit `feat: v2 rules (weapons, waves, kill refill, punch)`.

### Task 3: Arena + first person + throw/punch/pickup for the player

**Files:** Create `src/arena.js`, `src/fp.js`. Modify `src/main.js`, `index.html`. Delete `src/entities.js` once nothing imports it (end of Task 4).

**Interfaces — Produces:**
- `buildArena(scene) -> { pillars: {x, z, r}[] }`: sand floor radius 20, curved stone wall with arches, 4 broken pillars (also used to stop arrows/thrown weapons), warm sunset directional light + hemisphere light, light fog.
- `makeFP(camera, domElement) -> { yaw, pitch, locked, update(dt), setWeapon(name|null), swing(), punch() }`: pointer-lock mouse look (pitch clamped ±80°), eye height 1.7, view-model group parented to the camera showing a forearm + hand and the held weapon (low-poly meshes for gladius/spear/trident/bow; fists = two hands), swing/punch animate the view model.
- `makeWeaponMesh(name) -> THREE.Group` moves to `src/fighter.js` in Task 4; Task 3 creates it in `fp.js` and exports it.
- `state.thrown: {mesh, weapon, vx, vz, vy}[]` in main.js.

- [ ] **Step 1:** First click after load locks the pointer and starts the game; later clicks attack. A click that re-locks after Esc does not attack.
- [ ] **Step 2:** Movement relative to yaw; dash and slow time as v1. HUD: crosshair dot, meter, wave text. Slow-mo look: CSS `filter: saturate(0.4)` on the canvas plus arrow trails (Task 4).
- [ ] **Step 3:** Q with a throwable weapon: spawn thrown weapon from eye along the look direction at `THROW_SPEED`, spinning, gravity 9.8; player switches to fists. On hitting an enemy (Task 4 hooks `onThrownHit`), floor, wall or pillar it becomes a drop (clamped inside arena). E picks up the nearest drop as before (old weapon dropped unless fists).
- [ ] **Step 4: Verify (Playwright, scratchpad):** load, click (pointer lock may be unavailable headless: fall back to `fp.locked = true` via `__state` hook), screenshot first-person view of the arena with gladius visible; press Q → `__state.thrown.length === 1`, then after 2 s `thrown.length === 0` and `drops.length === 1` and the drop is within radius 20; press Q again with fists → nothing thrown, no errors; dispatch Esc/pointerlockchange then click → no attack happened (`__state.lastAttackAt` unchanged).
- [ ] **Step 5:** Commit `feat: first-person arena, throw and pickup`.

### Task 4: Animated gladiator enemies

**Files:** Create `src/assets.js`, `src/fighter.js`. Modify `src/main.js`. Delete `src/entities.js`.

**Interfaces:**
- Consumes: clip mapping from `docs/assets.md`, `WEAPONS`, `punchResult`, `addKillTime`, `inArc`.
- Produces: `loadGladiator() -> Promise<void>` (loads once); `makeFighter(scene, {weapon, look, scale=1}) -> { root, mixer, weapon, punched, alive, facing, setWeapon(name|null), play(action, {once?, fade=0.2}) }` where `look` = `{ color, helmet:'galea'|'crested'|'none', shield:'round'|'square'|'none' }`. Model cloned with `SkeletonUtils.clone`; gear and weapon attached to head/right-hand/left-hand bones (bone names recorded in `docs/assets.md`). Mixer updated with world dt.

- [ ] **Step 1:** Each enemy in a wave gets a distinct look. Walk/run blend by speed; idle when still.
- [ ] **Step 2:** Melee AI: approach to reach, windup (play attack clip; weapon glints red during the first 0.45 s; the hit check happens at the clip's strike moment), cooldown. Bow AI: keep 9–13 m, play draw clip 0.6 s, fire arrow (with trail), cooldown 1.4 s. Arrows and thrown weapons stop at pillars.
- [ ] **Step 3:** Player melee hit → kill (death clip, body stays until restart, drops weapon, `addKillTime`). Punch → `punchResult`: disarm = knockback 2 m + hit clip + drop weapon + `punched=true`. Thrown weapon hit → kill.
- [ ] **Step 4:** Disarmed AI: if a drop is within 6 m, walk to it and pick it up; else close in and punch (fists reach). Enemy punch kills the player after its windup.
- [ ] **Step 5: Verify (Playwright):** wave 1 has 2 enemies with different weapons and looks (screenshot); place an enemy in front, punch once → it holds `fists` and `drops.length === 1`; punch again → dead, meter increased by 1 (from a set value of 1 → 2); wave 3 screenshot shows archers drawing and an arrow with trail; disarmed enemy with no drop nearby moves toward the player (distance shrinks over 1 s). No console errors. Average frame time with 5 enemies < 33 ms in headless (log it).
- [ ] **Step 6:** Commit `feat: animated gladiator enemies`.

### Task 5: Boss, endings, polish, publish

**Files:** Modify `src/main.js`, `README.md`.

- [ ] **Step 1:** Boss = `makeFighter(..., {weapon:'trident', scale:1.4, look:{helmet:'crested', shield:'round', color:dark red}})` with v1 phase machine (chase → windup 0.6 s → lunge → recover 1.0 s), hurt once per recovery by melee, punch or thrown weapon; HUD shows 5 pips.
- [ ] **Step 2:** Start screen ("Click to fight", controls), death and win screens (fix v1's 24px leftover so they use 32px), R restart clears enemies, corpses, drops, arrows, thrown weapons, boss.
- [ ] **Step 3:** README: v2 controls, screenshot, credit "Characters and animations: Quaternius (CC0)".
- [ ] **Step 4: Verify:** `npm test` pass; `npm run build` succeeds; `du -sh dist` ≤ 20 MB; Playwright: boss windup screenshot, win via forced recovery hits, R → `enemies.length === 2`, `drops.length === 0`, `thrown.length === 0`, `arrows.length === 0`.
- [ ] **Step 5:** Commit `feat: gladiator boss, endings and README`.
