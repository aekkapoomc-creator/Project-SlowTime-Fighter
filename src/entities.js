import * as THREE from 'three';

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, ...extra });

// Low-poly body: cone torso + icosahedron head. Front is local +z.
function makeBody(color, scale = 1) {
  const g = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.4, 6), mat(color));
  torso.position.y = 0.7;
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 0), mat(color));
  head.position.y = 1.65;
  const hand = new THREE.Group(); // weapon mount, in front at hand height
  hand.position.set(0.35, 1.0, 0.4);
  g.add(torso, head, hand);
  g.userData.hand = hand;
  g.scale.setScalar(scale);
  return g;
}

export function makeWeaponMesh(name) {
  let m;
  if (name === 'sword') {
    m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 1.2), mat(0xdddddd));
    m.position.z = 0.6;
  } else if (name === 'spear') {
    m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 5), mat(0xa0743a));
    m.rotation.x = Math.PI / 2;
    m.position.z = 1.0;
  } else {
    m = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 4, 8, Math.PI), mat(0x7a4a1a));
    m.rotation.y = Math.PI / 2;
  }
  const g = new THREE.Group();
  g.add(m);
  g.userData.weapon = name;
  return g;
}

function setWeapon(body, name) {
  const hand = body.userData.hand;
  hand.clear();
  hand.add(makeWeaponMesh(name));
}

export function makePlayer(scene) {
  const mesh = makeBody(0x3a7bff);
  scene.add(mesh);
  const p = { mesh, weapon: 'sword', facing: 0, dashTime: 0, dashCooldown: 0, cooldown: 0, swing: 0 };
  setWeapon(mesh, p.weapon);
  return p;
}

export function equip(actor, name) {
  actor.weapon = name;
  setWeapon(actor.mesh, name);
}
