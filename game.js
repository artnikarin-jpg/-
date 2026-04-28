import * as THREE from 'https://unpkg.com/three@0.166.1/build/three.module.js';

const ui = {
  objective: document.getElementById('objective'),
  hint: document.getElementById('hint'),
  energy: document.getElementById('energy'),
  stability: document.getElementById('stability'),
  reactor: document.getElementById('reactor'),
  coolant: document.getElementById('coolant'),
  turbine: document.getElementById('turbine'),
  actionBtn: document.getElementById('actionBtn'),
};

const state = {
  stage: 0,
  energy: 100,
  reactor: 52,
  coolant: 50,
  turbine: 49,
  inApartment: true,
  driving: false,
  enteredPlant: false,
};

const objectives = [
  'Цель: осмотрите квартиру и выйдите через дверь.',
  'Цель: сядьте в машину и доезжайте до ЧАЭС.',
  'Цель: войдите на станцию и подойдите к пульту.',
  'Цель: удерживайте параметры в безопасной зоне 45–70%.',
];

const renderer = new THREE.WebGLRenderer({
  canvas: document.getElementById('gameCanvas'),
  antialias: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a1421);
scene.fog = new THREE.Fog(0x0a1421, 70, 280);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 500);

const hemi = new THREE.HemisphereLight(0xb7dcff, 0x263b2b, 0.5);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 0.95);
sun.position.set(35, 50, 20);
sun.castShadow = true;
scene.add(sun);

const clock = new THREE.Clock();
const keys = new Set();
const moveVec = new THREE.Vector3();
const forward = new THREE.Vector3();
const right = new THREE.Vector3();

const player = {
  position: new THREE.Vector3(-40, 1.7, 0),
  yaw: 0,
  pitch: 0,
  speed: 6,
};

function clamp100(v) {
  return Math.max(0, Math.min(100, v));
}

function buildBox(size, color, position, opts = {}) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(size[0], size[1], size[2]),
    new THREE.MeshStandardMaterial({ color, roughness: opts.roughness ?? 0.8 })
  );
  mesh.position.set(position[0], position[1], position[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(450, 300),
  new THREE.MeshStandardMaterial({ color: 0x364652, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Exterior world
buildBox([26, 14, 18], 0x5b6779, [-40, 7, 0]);
const car = buildBox([4.5, 1.3, 2.2], 0x7f2020, [-10, 0.75, 20], { roughness: 0.6 });
buildBox([2.6, 0.7, 2], 0x4a1717, [-10, 1.55, 20], { roughness: 0.6 });
buildBox([62, 24, 34], 0x727b84, [98, 12, 0]);
const gate = buildBox([6, 4, 0.5], 0x1b3044, [67, 2, 17]);
const panel = buildBox([6, 2.2, 1.5], 0x284b68, [110, 1.1, 6]);

// Apartment interior (walls, light, furniture)
const roomCenter = new THREE.Vector3(-40, 0, 0);
const roomSize = { w: 10, d: 8, h: 3.2 };

const roomFloor = new THREE.Mesh(
  new THREE.PlaneGeometry(roomSize.w, roomSize.d),
  new THREE.MeshStandardMaterial({ color: 0x7e6a4f, roughness: 0.95 })
);
roomFloor.rotation.x = -Math.PI / 2;
roomFloor.position.set(roomCenter.x, 0.01, roomCenter.z);
scene.add(roomFloor);

const roomCeil = new THREE.Mesh(
  new THREE.PlaneGeometry(roomSize.w, roomSize.d),
  new THREE.MeshStandardMaterial({ color: 0xd7dde5, roughness: 0.9 })
);
roomCeil.rotation.x = Math.PI / 2;
roomCeil.position.set(roomCenter.x, roomSize.h, roomCenter.z);
scene.add(roomCeil);

buildBox([roomSize.w, roomSize.h, 0.2], 0xdddce0, [roomCenter.x, roomSize.h / 2, roomCenter.z - roomSize.d / 2]);
buildBox([roomSize.w, roomSize.h, 0.2], 0xdddce0, [roomCenter.x, roomSize.h / 2, roomCenter.z + roomSize.d / 2]);
buildBox([0.2, roomSize.h, roomSize.d], 0xd4dbe3, [roomCenter.x - roomSize.w / 2, roomSize.h / 2, roomCenter.z]);
buildBox([0.2, roomSize.h, 2.6], 0xd4dbe3, [roomCenter.x + roomSize.w / 2, roomSize.h / 2, roomCenter.z - 2.7]);
buildBox([0.2, roomSize.h, 2.6], 0xd4dbe3, [roomCenter.x + roomSize.w / 2, roomSize.h / 2, roomCenter.z + 2.7]);

const apartmentDoor = buildBox([0.18, 2.5, 2.2], 0x6a4a2a, [roomCenter.x + roomSize.w / 2, 1.25, roomCenter.z]);
buildBox([2.2, 0.8, 0.8], 0x45627f, [roomCenter.x - 2.5, 0.4, -2.2]);
buildBox([1.4, 0.7, 2.2], 0x6a4f39, [roomCenter.x + 2, 0.35, 2.1]);
buildBox([0.9, 1.5, 0.9], 0x5d4635, [roomCenter.x + 3.3, 0.75, -2.4]);

const lamp = new THREE.PointLight(0xfff3d1, 0.9, 12);
lamp.position.set(roomCenter.x, 2.6, roomCenter.z);
scene.add(lamp);

function setHint(text) {
  ui.hint.textContent = text;
}

function getStability() {
  const safe = [state.reactor, state.coolant, state.turbine].filter((v) => v >= 45 && v <= 70).length;
  return Math.round((safe / 3) * 100);
}

function updateHUD() {
  ui.objective.textContent = objectives[state.stage] ?? objectives[3];
  ui.energy.textContent = `${Math.round(state.energy)}%`;
  ui.reactor.textContent = `${Math.round(state.reactor)}%`;
  ui.coolant.textContent = `${Math.round(state.coolant)}%`;
  ui.turbine.textContent = `${Math.round(state.turbine)}%`;
  ui.stability.textContent = `${getStability()}%`;
}

function consumeEnergy(v) {
  state.energy = clamp100(state.energy - v);
}

function distance(a, b) {
  return a.position.distanceTo(b.position);
}

function moveOutFromApartment() {
  state.inApartment = false;
  state.stage = 1;
  player.position.set(-32, 1.7, 10);
  player.yaw = -0.5;
  setHint('Вы вышли на улицу. Подойдите к машине и нажмите ACTION.');
}

function interact() {
  if (state.stage === 0 && distance({ position: player.position }, apartmentDoor) < 2.3) {
    moveOutFromApartment();
    return;
  }

  if (state.stage === 1 && distance({ position: player.position }, car) < 4.5 && !state.driving) {
    state.driving = true;
    setHint('Вы за рулём. Двигайтесь вперёд до станции.');
    return;
  }

  if (state.stage === 2 && distance({ position: player.position }, gate) < 6 && !state.enteredPlant) {
    state.enteredPlant = true;
    setHint('Вы на станции. Подойдите к пульту и управляйте параметрами 1/2/3.');
    return;
  }

  if (state.stage >= 3 && distance({ position: player.position }, panel) < 8) {
    state.reactor = clamp100(state.reactor + 2);
    state.coolant = clamp100(state.coolant + 1);
    state.turbine = clamp100(state.turbine + 1);
    consumeEnergy(0.3);
  }
}

function control(code) {
  if (state.stage < 3 || distance({ position: player.position }, panel) > 10) return;
  if (code === 'Digit1') state.reactor = clamp100(state.reactor + 5);
  if (code === 'Digit2') state.coolant = clamp100(state.coolant + 5);
  if (code === 'Digit3') state.turbine = clamp100(state.turbine + 5);
  consumeEnergy(0.7);
}

function drift(dt) {
  if (state.stage < 3) return;
  state.reactor = clamp100(state.reactor + (Math.random() - 0.49) * 8 * dt);
  state.coolant = clamp100(state.coolant + (Math.random() - 0.5) * 9 * dt);
  state.turbine = clamp100(state.turbine + (Math.random() - 0.52) * 8 * dt);
  consumeEnergy(1.3 * dt);

  if (getStability() === 100 && state.energy > 18) {
    setHint('Отлично! Параметры стабильны, смена проходит успешно.');
  }
  if (state.energy <= 0) {
    setHint('Энергия исчерпана. Обновите страницу, чтобы начать заново.');
  }
}

function constrainApartment() {
  if (!state.inApartment) return;
  const minX = roomCenter.x - roomSize.w / 2 + 0.4;
  const maxX = roomCenter.x + roomSize.w / 2 - 0.4;
  const minZ = roomCenter.z - roomSize.d / 2 + 0.4;
  const maxZ = roomCenter.z + roomSize.d / 2 - 0.4;
  player.position.x = THREE.MathUtils.clamp(player.position.x, minX, maxX);
  player.position.z = THREE.MathUtils.clamp(player.position.z, minZ, maxZ);
}

function updateMovement(dt) {
  moveVec.set(0, 0, 0);
  if (keys.has('KeyW')) moveVec.z += 1;
  if (keys.has('KeyS')) moveVec.z -= 1;
  if (keys.has('KeyA')) moveVec.x -= 1;
  if (keys.has('KeyD')) moveVec.x += 1;

  forward.set(Math.sin(player.yaw), 0, Math.cos(player.yaw));
  right.set(forward.z, 0, -forward.x);

  const speed = state.driving ? 16 : player.speed;
  if (moveVec.lengthSq() > 0) {
    moveVec.normalize();
    const movement = new THREE.Vector3();
    movement.addScaledVector(forward, moveVec.z * speed * dt);
    movement.addScaledVector(right, moveVec.x * speed * dt);
    player.position.add(movement);
    consumeEnergy((state.driving ? 0.4 : 0.8) * dt);
  }

  if (!state.inApartment) {
    player.position.x = THREE.MathUtils.clamp(player.position.x, -180, 180);
    player.position.z = THREE.MathUtils.clamp(player.position.z, -120, 120);
  }

  constrainApartment();

  if (state.stage === 1 && state.driving && player.position.x > 66) {
    state.stage = 2;
    state.driving = false;
    setHint('Вы доехали до ЧАЭС. Подойдите ко входу и нажмите ACTION.');
  }

  if (state.stage === 2 && state.enteredPlant && distance({ position: player.position }, panel) < 12) {
    state.stage = 3;
    setHint('Работа у пульта началась. Следите за параметрами и управляйте ими.');
  }
}

function updateCamera() {
  const head = new THREE.Vector3(player.position.x, 1.65, player.position.z);
  camera.position.copy(head);

  const lookDir = new THREE.Vector3(
    Math.sin(player.yaw) * Math.cos(player.pitch),
    Math.sin(player.pitch),
    Math.cos(player.yaw) * Math.cos(player.pitch)
  );
  camera.lookAt(head.clone().add(lookDir));
}

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  updateMovement(dt);
  drift(dt);
  updateCamera();
  updateHUD();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

let dragging = false;
let prevX = 0;
let prevY = 0;
const lookSpeed = 0.003;

function lookBy(dx, dy) {
  player.yaw -= dx * lookSpeed;
  player.pitch -= dy * lookSpeed;
  player.pitch = THREE.MathUtils.clamp(player.pitch, -1.35, 1.35);
}

renderer.domElement.addEventListener('mousedown', (e) => {
  dragging = true;
  prevX = e.clientX;
  prevY = e.clientY;
});
window.addEventListener('mouseup', () => { dragging = false; });
window.addEventListener('mousemove', (e) => {
  if (!dragging) return;
  lookBy(e.clientX - prevX, e.clientY - prevY);
  prevX = e.clientX;
  prevY = e.clientY;
});

renderer.domElement.addEventListener('touchstart', (e) => {
  const t = e.touches[0];
  dragging = true;
  prevX = t.clientX;
  prevY = t.clientY;
}, { passive: true });
renderer.domElement.addEventListener('touchmove', (e) => {
  if (!dragging) return;
  const t = e.touches[0];
  lookBy(t.clientX - prevX, t.clientY - prevY);
  prevX = t.clientX;
  prevY = t.clientY;
}, { passive: true });
renderer.domElement.addEventListener('touchend', () => { dragging = false; }, { passive: true });

window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'KeyE') interact();
  if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') control(e.code);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

function bindTouchButton(btn) {
  const code = btn.dataset.key;
  if (!code) return;

  const press = (on) => {
    if (on) {
      keys.add(code);
      if (code.startsWith('Digit')) control(code);
    } else {
      keys.delete(code);
    }
  };

  btn.addEventListener('touchstart', (e) => { e.preventDefault(); press(true); }, { passive: false });
  btn.addEventListener('touchend', () => press(false));
  btn.addEventListener('mousedown', () => press(true));
  btn.addEventListener('mouseup', () => press(false));
  btn.addEventListener('mouseleave', () => press(false));
}

document.querySelectorAll('[data-key]').forEach(bindTouchButton);
ui.actionBtn.addEventListener('click', interact);
ui.actionBtn.addEventListener('touchstart', (e) => { e.preventDefault(); interact(); }, { passive: false });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

setHint('Осмотритесь: зажмите мышь (или ведите пальцем по экрану), чтобы смотреть по сторонам.');
updateHUD();
frame();
