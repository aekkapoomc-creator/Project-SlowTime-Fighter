import * as THREE from 'three';
import { updateMeter, clampToArena, inArc, waveEnemies, nearestPickup, WEAPONS, METER_MAX, ARENA_RADIUS } from './logic.js';
import { makePlayer, equip, makeEnemy, makeArrow, makeDrop, flash, makeBoss } from './entities.js';

const PLAYER_SPEED = 7, DASH_SPEED = 25, DASH_TIME = 0.15, DASH_COOLDOWN = 0.8, SLOW_SCALE = 0.25;

// --- scene ---
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1b1d24);
scene.fog = new THREE.Fog(0x1b1d24, 30, 60);
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 200);
scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x30281e, 1.2));
const sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.position.set(10, 20, 5);
scene.add(sun);
const ground = new THREE.Mesh(
  new THREE.CircleGeometry(ARENA_RADIUS, 24),
  new THREE.MeshStandardMaterial({ color: 0x4d5a3c, flatShading: true }),
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// --- input ---
const keys = new Set();
const mouse = new THREE.Vector2();
let clicked = false, pickupPressed = false;
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'Space') e.preventDefault();
  if (e.code === 'KeyE' && !e.repeat) pickupPressed = true; // holding E must not swap back and forth
  if (e.code === 'KeyR' && (state.stage === 'dead' || state.stage === 'won')) resetGame();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear()); // keys held while tabbing away never get a keyup
addEventListener('mousemove', (e) => mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1));
addEventListener('mousedown', () => {
  if (state.stage === 'start') startGame();
  else clicked = true;
});

// --- state ---
const player = makePlayer(scene);
export const state = { stage: 'start', wave: 0, timeScale: 1, meter: METER_MAX, enemies: [], arrows: [], drops: [], boss: null };
window.__state = state; // exposed for automated browser checks
window.__jump = (i) => { clearWorld(); state.stage = 'waves'; ui.msg.textContent = ''; if (i < 3) { state.wave = i; spawnWave(i); } else startBoss(); };

const ui = {
  tint: document.getElementById('tint'),
  fill: document.getElementById('meterFill'),
  info: document.getElementById('info'),
  msg: document.getElementById('msg'),
};
ui.msg.textContent = 'SLOWTIME FIGHTER\nClick to start\n\nWASD move · Click attack · Shift dash\nSpace slow time · E pick up weapon';
ui.msg.style.fontSize = '24px';

function clearWorld() {
  for (const list of [state.enemies, state.arrows, state.drops]) {
    for (const o of list) scene.remove(o.mesh);
    list.length = 0;
  }
  if (state.boss) scene.remove(state.boss.mesh);
  state.boss = null;
}

export function resetGame() {
  clearWorld();
  player.mesh.position.set(0, 0, 0);
  player.dashTime = player.dashCooldown = player.cooldown = player.swing = 0;
  equip(player, 'sword');
  state.meter = METER_MAX;
  state.timeScale = 1;
  state.wave = 0;
  waveTimer = 0;
  startGame();
}

function startGame() {
  state.stage = 'waves';
  ui.msg.textContent = '';
  spawnWave(0);
}

// --- loop ---
const clock = new THREE.Clock();
const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const aim = new THREE.Vector3();

function updatePlayer(dt) {
  const p = player.mesh.position;
  raycaster.setFromCamera(mouse, camera);
  if (raycaster.ray.intersectPlane(groundPlane, aim)) player.facing = Math.atan2(aim.x - p.x, aim.z - p.z);
  player.mesh.rotation.y = player.facing;

  let mx = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
  let mz = (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0);
  const len = Math.hypot(mx, mz);
  if (len) { mx /= len; mz /= len; }

  player.dashCooldown -= dt;
  if ((keys.has('ShiftLeft') || keys.has('ShiftRight')) && player.dashCooldown <= 0) {
    player.dashTime = DASH_TIME;
    player.dashCooldown = DASH_COOLDOWN;
    // dash toward movement, or toward aim if standing still
    player.dashDir = len ? { x: mx, z: mz } : { x: Math.sin(player.facing), z: Math.cos(player.facing) };
  }
  if (player.dashTime > 0) {
    player.dashTime -= dt;
    mx = player.dashDir.x * DASH_SPEED / PLAYER_SPEED;
    mz = player.dashDir.z * DASH_SPEED / PLAYER_SPEED;
  }
  const next = clampToArena(p.x + mx * PLAYER_SPEED * dt, p.z + mz * PLAYER_SPEED * dt);
  p.x = next.x;
  p.z = next.z;
}

function updateCamera() {
  const p = player.mesh.position;
  camera.position.set(p.x, 16, p.z + 11);
  camera.lookAt(p.x, 0, p.z);
}

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05); // clamp so a hidden tab doesn't teleport things
  if (state.stage === 'waves' || state.stage === 'boss') {
    const m = updateMeter(state.meter, keys.has('Space'), dt);
    state.meter = m.meter;
    state.timeScale = m.slow ? SLOW_SCALE : 1;
    updatePlayer(dt);
    const wdt = dt * state.timeScale; // world time: slowed by Space
    world(dt, wdt);
  }
  clicked = pickupPressed = false;
  ui.tint.style.opacity = state.timeScale < 1 ? 0.18 : 0;
  ui.fill.style.width = `${(state.meter / METER_MAX) * 100}%`;
  updateCamera();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

const ENEMY_SPEED = 3, ENEMY_WINDUP = 0.4, BOW_WINDUP = 0.5, BOW_MIN = 8, BOW_MAX = 12, BODY_RADIUS = 0.6;
let waveTimer = 0;

function spawnWave(i) {
  const kinds = waveEnemies(i);
  kinds.forEach((w, k) => {
    const a = (k / kinds.length) * Math.PI * 2 + Math.random() * 0.3;
    state.enemies.push(makeEnemy(scene, w, Math.sin(a) * (ARENA_RADIUS - 1), Math.cos(a) * (ARENA_RADIUS - 1)));
  });
  ui.info.textContent = `WAVE ${i + 1} / 3`;
}

function killPlayer() {
  if (player.dashTime > 0 || (state.stage !== 'waves' && state.stage !== 'boss')) return; // dash = brief dodge; a win can't become a death
  state.stage = 'dead';
  state.timeScale = 1;
  ui.msg.textContent = 'YOU DIED\nPress R to restart';
}

function killEnemy(e) {
  e.alive = false;
  scene.remove(e.mesh);
  state.drops.push(makeDrop(scene, e.weapon, e.mesh.position.x, e.mesh.position.z));
}

function playerAttack(dt) {
  player.cooldown -= dt;
  player.swing = Math.max(0, player.swing - dt);
  // swing animation: sweep the hand across the arc
  player.mesh.userData.hand.rotation.y = player.swing > 0 ? (player.swing / 0.15 - 0.5) * 1.6 : 0;
  if (!clicked || player.cooldown > 0) return;
  const w = WEAPONS[player.weapon];
  player.cooldown = w.cooldown;
  player.swing = 0.15;
  const p = player.mesh.position;
  if (player.weapon === 'bow') {
    state.arrows.push(makeArrow(scene, p.x, p.z, player.facing, true));
    return;
  }
  for (const e of state.enemies) {
    const q = e.mesh.position;
    if (inArc(p.x, p.z, player.facing, q.x, q.z, w.reach + BODY_RADIUS, w.arc)) killEnemy(e);
  }
  if (state.boss) hitBoss(inArc(p.x, p.z, player.facing, state.boss.mesh.position.x, state.boss.mesh.position.z, w.reach + 1.2, w.arc));
}

function updateEnemies(wdt) {
  const p = player.mesh.position;
  for (const e of state.enemies) {
    if (!e.alive) continue;
    const q = e.mesh.position;
    const dx = p.x - q.x, dz = p.z - q.z, dist = Math.hypot(dx, dz);
    e.cooldown -= wdt;
    if (e.windup > 0) {
      e.windup -= wdt;
      if (e.windup <= 0) {
        flash(e, false);
        if (e.weapon === 'bow') state.arrows.push(makeArrow(scene, q.x, q.z, e.facing, false));
        else if (inArc(q.x, q.z, e.facing, p.x, p.z, WEAPONS[e.weapon].reach + BODY_RADIUS, WEAPONS[e.weapon].arc)) killPlayer();
        e.cooldown = WEAPONS[e.weapon].cooldown + 0.8;
      }
      continue; // committed to the attack: no turning, no moving
    }
    e.facing = Math.atan2(dx, dz);
    e.mesh.rotation.y = e.facing;
    const reach = WEAPONS[e.weapon].reach;
    let dir = 1; // 1 = toward player, -1 = away
    if (e.weapon === 'bow') dir = dist > BOW_MAX ? 1 : dist < BOW_MIN ? -1 : 0;
    else if (dist <= reach) dir = 0;
    if (dir && dist > 0) {
      q.x += (dx / dist) * ENEMY_SPEED * dir * wdt;
      q.z += (dz / dist) * ENEMY_SPEED * dir * wdt;
    }
    const inRange = e.weapon === 'bow' ? dist <= BOW_MAX + 2 : dist <= reach + BODY_RADIUS;
    if (inRange && e.cooldown <= 0) {
      e.windup = e.weapon === 'bow' ? BOW_WINDUP : ENEMY_WINDUP;
      flash(e, true);
    }
  }
  // keep enemies from stacking on each other
  for (const a of state.enemies) for (const b of state.enemies) {
    if (a === b) continue;
    const pa = a.mesh.position, pb = b.mesh.position;
    const dx = pa.x - pb.x, dz = pa.z - pb.z, d = Math.hypot(dx, dz);
    if (d > 0 && d < 1.2) { pa.x += (dx / d) * (1.2 - d) * 0.5; pa.z += (dz / d) * (1.2 - d) * 0.5; }
  }
  for (const e of state.enemies) {
    const c = clampToArena(e.mesh.position.x, e.mesh.position.z);
    e.mesh.position.x = c.x; e.mesh.position.z = c.z;
  }
  state.enemies = state.enemies.filter((e) => e.alive);
}

function updateArrows(dt, wdt) {
  const p = player.mesh.position;
  for (const a of state.arrows) {
    const step = WEAPONS.bow.arrowSpeed * (a.fromPlayer ? dt : wdt); // player arrows ignore slow-mo
    a.mesh.position.x += a.vx * step;
    a.mesh.position.z += a.vz * step;
    const m = a.mesh.position;
    if (a.fromPlayer) {
      for (const e of state.enemies) {
        if (e.alive && Math.hypot(e.mesh.position.x - m.x, e.mesh.position.z - m.z) < BODY_RADIUS) { killEnemy(e); a.dead = true; break; }
      }
      if (!a.dead && state.boss && Math.hypot(state.boss.mesh.position.x - m.x, state.boss.mesh.position.z - m.z) < 1.2) { hitBoss(true); a.dead = true; }
    } else if (Math.hypot(p.x - m.x, p.z - m.z) < 0.5) {
      killPlayer();
      if (state.stage === 'dead') a.dead = true;
    }
    if (Math.hypot(m.x, m.z) > ARENA_RADIUS + 5) a.dead = true;
    if (a.dead) scene.remove(a.mesh);
  }
  state.arrows = state.arrows.filter((a) => !a.dead);
  state.enemies = state.enemies.filter((e) => e.alive);
}

function updatePickup() {
  if (!pickupPressed) return;
  const p = player.mesh.position;
  const d = nearestPickup(p.x, p.z, state.drops, 1.5);
  if (!d) return;
  const old = player.weapon;
  equip(player, d.weapon);
  scene.remove(d.mesh);
  state.drops.splice(state.drops.indexOf(d), 1);
  state.drops.push(makeDrop(scene, old, p.x, p.z));
}

function updateWaves(wdt) {
  if (state.stage !== 'waves' || state.enemies.length) return;
  waveTimer += wdt;
  if (waveTimer < 2) return;
  waveTimer = 0;
  if (state.wave < 2) spawnWave(++state.wave);
  else startBoss();
}

const BOSS_SPEED = 4, BOSS_WINDUP = 0.6, BOSS_LUNGE_SPEED = 22, BOSS_LUNGE_TIME = 0.35, BOSS_RECOVER = 1.0, BOSS_RADIUS = 1.5;

function startBoss() {
  state.stage = 'boss';
  state.boss = makeBoss(scene);
  showBossHp();
}

function showBossHp() {
  ui.info.textContent = `BOSS ${'■'.repeat(state.boss.hp)}${'□'.repeat(5 - state.boss.hp)}`;
}

// Player hits only count during recovery, once per recovery.
function hitBoss(hit) {
  const b = state.boss;
  if (!hit || !b || b.phase !== 'recover' || b.hitThisRecover) return;
  b.hitThisRecover = true;
  b.hp -= 1;
  showBossHp();
  if (b.hp <= 0) {
    scene.remove(b.mesh);
    state.boss = null;
    state.stage = 'won';
    state.timeScale = 1;
    ui.msg.textContent = 'YOU WIN\nPress R to play again';
  }
}

function updateBoss(wdt) {
  const b = state.boss;
  if (!b) return;
  const p = player.mesh.position, q = b.mesh.position;
  const dx = p.x - q.x, dz = p.z - q.z, dist = Math.hypot(dx, dz);
  b.t += wdt;
  if (b.phase === 'chase') {
    b.facing = Math.atan2(dx, dz);
    if (dist > 0) { q.x += (dx / dist) * BOSS_SPEED * wdt; q.z += (dz / dist) * BOSS_SPEED * wdt; }
    if (dist < 6) { b.phase = 'windup'; b.t = 0; flash(b, true); }
  } else if (b.phase === 'windup') {
    b.facing = Math.atan2(dx, dz); // tracks you until the lunge starts
    if (b.t >= BOSS_WINDUP) { b.phase = 'lunge'; b.t = 0; flash(b, false); }
  } else if (b.phase === 'lunge') {
    q.x += Math.sin(b.facing) * BOSS_LUNGE_SPEED * wdt;
    q.z += Math.cos(b.facing) * BOSS_LUNGE_SPEED * wdt;
    if (dist < BOSS_RADIUS) killPlayer();
    if (b.t >= BOSS_LUNGE_TIME) { b.phase = 'recover'; b.t = 0; b.hitThisRecover = false; }
  } else if (b.t >= BOSS_RECOVER) {
    b.phase = 'chase'; b.t = 0;
  }
  b.mesh.rotation.y = b.facing;
  const c = clampToArena(q.x, q.z);
  q.x = c.x; q.z = c.z;
}

function world(dt, wdt) {
  playerAttack(dt);
  updateEnemies(wdt);
  updateArrows(dt, wdt);
  updateBoss(wdt);
  updatePickup();
  updateWaves(wdt);
}

frame();
