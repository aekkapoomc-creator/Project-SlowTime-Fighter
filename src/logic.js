// Pure game rules. No Three.js here so they can be unit tested in Node.

export const WEAPONS = {
  sword: { reach: 1.6, arc: Math.PI * 0.6, cooldown: 0.35 },
  spear: { reach: 2.8, arc: Math.PI * 0.15, cooldown: 0.6 },
  bow: { reach: Infinity, arc: 0, cooldown: 0.9, arrowSpeed: 14 },
};

export const METER_MAX = 3;
const DRAIN = 1; // per second -> 3 s of slow time
const REFILL = 0.5; // per second -> 6 s to refill

export function updateMeter(meter, wantSlow, dt) {
  if (wantSlow && meter > 0) {
    const next = Math.max(0, meter - DRAIN * dt);
    return { meter: next, slow: next > 0 };
  }
  return { meter: Math.min(METER_MAX, meter + (wantSlow ? 0 : REFILL * dt)), slow: false };
}

// facing 0 = +z, PI/2 = +x (matches atan2(dx, dz)).
export function inArc(ax, az, facing, bx, bz, reach, arc) {
  const dx = bx - ax, dz = bz - az;
  if (Math.hypot(dx, dz) > reach) return false;
  let diff = Math.atan2(dx, dz) - facing;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff)); // wrap to [-PI, PI]
  return Math.abs(diff) <= arc / 2;
}

const WAVES = [
  [5, ['sword']],
  [10, ['sword', 'spear']],
  [15, ['sword', 'spear', 'bow']],
];

export function waveEnemies(waveIndex) {
  const [count, kinds] = WAVES[waveIndex];
  return Array.from({ length: count }, (_, i) => kinds[i % kinds.length]);
}

export const ARENA_RADIUS = 20;

export function clampToArena(x, z, radius = ARENA_RADIUS) {
  const d = Math.hypot(x, z);
  return d <= radius ? { x, z } : { x: (x / d) * radius, z: (z / d) * radius };
}

export function nearestPickup(x, z, items, range) {
  let best = null, bestD = range;
  for (const it of items) {
    const d = Math.hypot(it.x - x, it.z - z);
    if (d <= bestD) { best = it; bestD = d; }
  }
  return best;
}
