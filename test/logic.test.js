import { test } from 'node:test';
import assert from 'node:assert/strict';
import { updateMeter, inArc, waveEnemies, clampToArena, nearestPickup, WEAPONS } from '../src/logic.js';

test('slow time drains meter while held', () => {
  assert.deepEqual(updateMeter(3, true, 1), { meter: 2, slow: true });
});

test('empty meter cannot slow time and never goes below 0', () => {
  assert.deepEqual(updateMeter(0, true, 1), { meter: 0, slow: false });
  assert.deepEqual(updateMeter(0.5, true, 1), { meter: 0, slow: false });
});

test('meter refills when released and caps at 3', () => {
  assert.deepEqual(updateMeter(2.9, false, 1), { meter: 3, slow: false });
  assert.deepEqual(updateMeter(1, false, 2), { meter: 2, slow: false });
});

test('inArc hits target in front within reach (facing 0 = +z)', () => {
  const s = WEAPONS.sword;
  assert.equal(inArc(0, 0, 0, 0, 1.5, s.reach, s.arc), true);
});

test('inArc misses target behind or out of reach', () => {
  const s = WEAPONS.sword;
  assert.equal(inArc(0, 0, 0, 0, -1.5, s.reach, s.arc), false);
  assert.equal(inArc(0, 0, 0, 0, 2, s.reach, s.arc), false);
});

test('inArc handles facing +x (PI/2)', () => {
  assert.equal(inArc(0, 0, Math.PI / 2, 1, 0, 1.6, 0.3), true);
  assert.equal(inArc(0, 0, Math.PI / 2, 0, 1, 1.6, 0.3), false);
});

test('wave 1 is 5 swords', () => {
  assert.deepEqual(waveEnemies(0), ['sword', 'sword', 'sword', 'sword', 'sword']);
});

test('wave 2 is 10 swords and spears, no bows', () => {
  const w = waveEnemies(1);
  assert.equal(w.length, 10);
  assert.ok(w.includes('spear') && w.includes('sword') && !w.includes('bow'));
});

test('wave 3 is 15 and includes bows', () => {
  const w = waveEnemies(2);
  assert.equal(w.length, 15);
  assert.ok(w.includes('bow') && w.includes('spear') && w.includes('sword'));
});

test('clampToArena pulls outside points to the edge', () => {
  assert.deepEqual(clampToArena(30, 0, 20), { x: 20, z: 0 });
  assert.deepEqual(clampToArena(3, 4, 20), { x: 3, z: 4 });
});

test('nearestPickup returns null when nothing in range', () => {
  assert.equal(nearestPickup(0, 0, [], 1.5), null);
  assert.equal(nearestPickup(0, 0, [{ x: 2, z: 0 }], 1.5), null);
});

test('nearestPickup picks the closest item in range', () => {
  const near = { x: 0.5, z: 0 };
  assert.equal(nearestPickup(0, 0, [{ x: 1, z: 0 }, near], 1.5), near);
});
