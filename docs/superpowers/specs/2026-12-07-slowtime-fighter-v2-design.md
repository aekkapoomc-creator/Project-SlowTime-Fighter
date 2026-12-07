# SlowTime Fighter v2: Design

## Intent
Portfolio piece, second version. The player found v1 playable but wants it to feel like a real first-person fighter: gladiators in an arena, human-looking characters that move naturally, fewer but tougher fights, and throw-and-punch combat. Inspired by the feel of SUPERHOT (first person, one-hit deaths, throwing weapons, punching), but with our own gladiator look and our own slow-time rule.

## Goals
- First-person camera with mouse look.
- Throw the held weapon; fight bare-handed with punches.
- Waves of 2, 3, 5 enemies, each wave mixing different weapons, then the boss.
- Realistic-proportion human characters with natural animation (not blocky, not clunky).
- Gladiator theme: sand arena, stone walls, pillars, old weapons.
- Slow time keeps the Space meter, and kills refill it.

## Non-goals
Phone controls, sound/music, multiplayer, saved progress, slow-time upgrades (still "later"), story or menus beyond start/win/death.

## Anti-goals
- Characters that look like stiff mannequins or toys.
- A copy of SUPERHOT's look (white world, red crystal enemies) or its "time moves when you move" rule.
- Deaths with no warning.
- A game that takes a long time to load from the link.

## Approaches considered
1. Characters built from shapes in code, animated by code. Consistent style, nothing to download, but movement is mannequin-like.
2. **Chosen by the user:** free ready-made animated characters. Natural movement from day one. Costs: asset download, fitting gladiator gear on them, heavier page.
Decided: option 2, and it must look real, not clunky.

## Decided by the user
- First-person view.
- Q throws the held weapon; click with empty hands punches.
- Waves: 2, 3, 5 enemies, mixed weapons.
- Gladiator theme with old weapons and environment.
- Slow time: Space hold, 3 s meter, world x0.25. **Kills refill the meter.**
- Ready-made animated human models, looking real.

## Design (my calls unless marked)
- **Characters:** Quaternius "Universal Base Characters" (CC0, glTF) for realistic human bodies, animated with Quaternius "Universal Animation Library" 1 and 2 (CC0, glTF, same rig): idle, walk, run, melee attacks, hit reaction, death. Animations blend smoothly into each other (no snapping). Source: https://quaternius.com/packs/universalanimationlibrary.html
- **Gladiator gear:** helmet, shield and weapons are low-poly meshes attached to the head and hand bones. Each enemy gets a different helmet/shield/color so they read apart. Boss is bigger with a crested helmet and heavier armor.
- **Weapons (old style):** gladius (short sword, fast), spear (long reach), trident (long reach, wide), bow (arrows), and fists. Every weapon can be thrown.
- **First person:** mouse look with pointer lock (click to capture the mouse, Esc releases it). The player sees their own hands and weapon at the bottom of the screen. Player body is not shown.
- **Controls:** WASD move, mouse look, click attack/punch, Q throw, E pick up, Shift dash, Space slow time, R restart.
- **Throwing:** weapon flies straight where you look, kills the first enemy it hits, then drops to the ground where it can be picked up. A thrown bow also kills (simple and fun).
- **Punching:** short reach. First punch knocks the enemy back and makes them drop their weapon (they then come at you bare-handed); second punch kills.
- **Unarmed enemies:** an enemy who lost its weapon walks to the nearest dropped weapon if one is close, else punches. Enemy punches also kill the player (one hit = dead).
- **Waves (mix my call):** wave 1 = gladius + spear; wave 2 = gladius + trident + bow; wave 3 = gladius, spear, trident, bow, bow. Then boss.
- **Slow time:** each kill adds 1 s (meter max 3 s). Meter also refills on its own at 0.25 s per second (half of v1) so you're never stuck empty.
- **Enemy fairness:** every enemy attack has a visible windup (raise weapon + red glint on the weapon) before it can hit. Archers draw the bow visibly before shooting.
- **Boss:** keeps v1 rules (windup, lunge, hurt only during recovery, 5 hits), now as a big armored gladiator. Throwing a weapon during recovery counts as a hit. Punches count.
- **Death:** enemies play a death animation and fall; no gore.
- **Arena:** round sand floor, curved stone wall with arches, a few broken pillars (also block arrows), torches or warm sunset light, dust in the air. Low-poly, warm colors.
- **Slow-mo look:** colors desaturate slightly and arrows leave short trails, instead of v1's blue tint.
- **HUD:** small slow-time meter, wave/boss info, crosshair dot.

## Constraints
- Stays Three.js + Vite on GitHub Pages; existing logic tests keep passing or are updated.
- Assets must be CC0 or similarly free to publish in a public repo. Credit Quaternius in the README anyway.
- Page should load in a few seconds: keep total model + animation files small (target under 15 MB, trim unused animations).
- Assets download from itch.io. If automated download is blocked, the user downloads the zip once and uploads it; the plan covers both.

## Left to the builder
Exact speeds, reach, timings, which animation clips map to which action, helmet and shield shapes, colors, light setup.

## Known risks
- If the free packs lack a good throw or punch animation, use the closest clip (e.g. a melee swing) and adjust.
- First-person hands may come from the same character model's arms or a simple separate hand mesh, whichever looks better.
