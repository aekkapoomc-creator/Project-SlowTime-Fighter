import * as THREE from 'three';
import { updateMeter, clampToArena, METER_MAX, ARENA_RADIUS } from './logic.js';
import { makePlayer, equip } from './entities.js';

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
  if (e.code === 'KeyE') pickupPressed = true;
  if (e.code === 'KeyR' && (state.stage === 'dead' || state.stage === 'won')) resetGame();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('mousemove', (e) => mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1));
addEventListener('mousedown', () => {
  if (state.stage === 'start') startGame();
  else clicked = true;
});

// --- state ---
const player = makePlayer(scene);
export const state = { stage: 'start', wave: 0, timeScale: 1, meter: METER_MAX, enemies: [], arrows: [], drops: [], boss: null };
window.__state = state; // exposed for automated browser checks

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
  startGame();
}

function startGame() {
  state.stage = 'waves';
  ui.msg.textContent = '';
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

// Enemies, arrows, pickups and boss are added in later tasks.
function world(dt, wdt) {}

frame();
