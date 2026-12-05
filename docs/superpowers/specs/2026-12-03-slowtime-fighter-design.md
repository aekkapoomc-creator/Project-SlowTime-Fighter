# SlowTime Fighter: Design

## Intent
Personal portfolio game. Low-poly 3D fighter that runs in a browser. The player can slow time, but one hit kills them. Must be playable from a link and show craft in a short session (about 3 minutes).

## Goals
- Stage 1: swarm of enemies, in waves.
- Stage 2: one-on-one boss duel.
- Slow-time power on a meter that drains while used and refills when released.
- Instant restart after death.
- Published free on GitHub Pages.

## Non-goals
Slow-time upgrades (planned for a later version), phone controls, sound, menus beyond start/restart, multiplayer, saved progress, imported 3D models, physics engine.

## Anti-goals
A game that feels unfair (deaths with no warning), or that needs more than a link to play.

## Approach (chosen)
Plain Three.js + Vite. Characters are low-poly shapes built in code. Hit checks are distance checks. Slow-mo scales the game clock. Rejected: physics engine (setup cost, no payoff for one-hit-death), full engine (heavy, hard to test without its editor).

## Design
- **Camera:** angled top-down, follows the player.
- **Controls (user's choice):** WASD move, mouse click = attack with held weapon, Shift = quick dash, Space hold = slow time, E = pick up weapon.
- **Player:** 1 hit = dead. Dash gives brief dodge only; no health. Starts with a sword.
- **Slow time (user's choice):** meter lasts 3 s, refills in about 6 s (my call). World speed x0.25 while held (my call). Player moves and attacks at normal speed while time is slowed. Upgrades (longer meter etc.) planned for later, not in this version.
- **Weapons (user's choice: variety by wave, pick up from defeated enemies; stats my call):**
  - Sword: short reach arc, fast.
  - Spear: long reach straight thrust, slower.
  - Bow: fires an arrow, slowest; arrows travel, so slow-mo lets you dodge them.
  - Every enemy drops its weapon on death. Player stands on it and presses E to swap; old weapon is left on the ground. One weapon held at a time. Weapons never break. Held weapon carries into the boss stage.
- **Stage 1 (my call on counts):** 3 waves (5, 10, 15 enemies). Wave 1 all swords. Wave 2 swords + spears. Wave 3 swords + spears + bows. Melee enemies walk at the player; bow enemies keep distance and shoot. Enemy dies in 1 hit. Any enemy weapon or arrow touching the player kills them.
- **Stage 2 boss (my call):** 1 boss, 5 hit points. Cycle: chase, red flash windup (about 0.6 s), lunge, short recovery. Any player hit during recovery deals 1 damage (arrows included). Lunge touching the player kills them.
- **Flow:** start screen, stage 1, stage 2, win screen. Death shows "You died, press R". R restarts from stage 1.
- **Look:** flat-shaded low-poly, one color per side (player blue, enemies red, boss large and dark red), simple ground plane. Slow-mo gets a blue-tint overlay.
- **Files:** `index.html`, `src/main.js` (loop and stages), `src/entities.js` (player, enemy, boss, weapons, arrows), `package.json`. Kept small on purpose.

## Testing
One automated check of the hit and slow-time math (pure functions). Gameplay verified by running it in a headless browser and taking screenshots.

## Left to the builder
Exact speeds, sizes, colors, and timings. Tune by feel.

## Known limits
Desktop browsers with keyboard and mouse only. Not tested on Safari.
