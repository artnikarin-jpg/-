import * as THREE from 'https://unpkg.com/three@0.166.1/build/three.module.js';

const canvas = document.getElementById('gameCanvas');
const objectiveEl = document.getElementById('objective');
const hintEl = document.getElementById('hint');
const energyEl = document.getElementById('energy');
const stabilityEl = document.getElementById('stability');
const reactorEl = document.getElementById('reactor');
const coolantEl = document.getElementById('coolant');
const turbineEl = document.getElementById('turbine');
const actionBtn = document.getElementById('actionBtn');

const state = {
  stage: 0,
  energy: 100,
  reactor: 50,
  coolant: 50,
  turbine: 50,
  inCar: false,
  enteredPlant: false,
};

const stageText = [
  'Цель: выйди из квартиры и доберись до авто.',
  'Цель: сядь в авто и доедь до ЧАЭС (удерживай W).',
  'Цель: зайди в здание ЧАЭС и подойди к пульту.',
  'Цель: удерживай параметры в зоне 45-70% своими действиями.',
];

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1320);
scene.fog = new THREE.Fog(0x0b1320, 60, 220);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 2.4, 8);

const hemi = new THREE.HemisphereLight(0xaad7ff, 0x1f2f1f, 0.9);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 0.9);
sun.position.set(28, 40, 18);
sun.castShadow = true;
scene.add(sun);

const world = new THREE.Group();
scene.add(world);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(360, 220),
  new THREE.MeshStandardMaterial({ color: 0x31424b, roughness: 1 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
world.add(floor);

function box(w, h, d, color, x, y, z) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.75 })
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  world.add(mesh);
  return mesh;
}

// Apartment block + room
box(26, 14, 18, 0x59687e, -30, 7, 0);
const apartmentDoor = box(2, 3, 0.3, 0x203349, -18, 1.5, 8.9);

// Car area
const car = box(4, 1.4, 2.2, 0x7a1f1f, -2, 0.8, 25);
box(2.2, 0.7, 2, 0x3f1616, -2, 1.65, 25);

// Plant building
box(56, 22, 32, 0x727d87, 82, 11, 0);
const plantGate = box(5, 4, 0.5, 0x1b2b38, 54, 2, 15.8);
const controlPanel = box(5, 2.1, 1.4, 0x243e57, 90, 1.1, 4);

for (let i = 0; i < 9; i += 1) {
  box(5, 18, 5, 0x5a5f67, 72 + i * 3.8, 9, -22);
}

const clock = new THREE.Clock();
const keys = new Set();
const tmpV = new THREE.Vector3();
let yaw = Math.PI;

const player = {
  position: new THREE.Vector3(-24, 1.7, 7),
  speed: 11,
};

function near(obj, dist) {
  return player.position.distanceTo(obj.position) <= dist;
}

function updateHud() {
  energyEl.textContent = `${Math.round(state.energy)}%`;
  reactorEl.textContent = `${Math.round(state.reactor)}%`;
  coolantEl.textContent = `${Math.round(state.coolant)}%`;
  turbineEl.textContent = `${Math.round(state.turbine)}%`;
  const safe = [state.reactor, state.coolant, state.turbine].filter((v) => v >= 45 && v <= 70).length;
  stabilityEl.textContent = `${Math.round((safe / 3) * 100)}%`;
  objectiveEl.textContent = stageText[state.stage];
}

function consume(v) {
  state.energy = Math.max(0, state.energy - v);
}

function clampMetrics() {
  state.reactor = Math.max(0, Math.min(100, state.reactor));
  state.coolant = Math.max(0, Math.min(100, state.coolant));
  state.turbine = Math.max(0, Math.min(100, state.turbine));
}

function interact() {
  if (state.stage === 0 && near(apartmentDoor, 5)) {
    state.stage = 1;
    hintEl.textContent = 'Иди к машине. Рядом с ней нажми ACTION, чтобы сесть.';
    return;
  }

  if (state.stage === 1 && near(car, 6) && !state.inCar) {
    state.inCar = true;
    hintEl.textContent = 'Ты в машине. Удерживай W/▲, чтобы ехать к ЧАЭС.';
    return;
  }

  if (state.stage === 2 && near(plantGate, 6) && !state.enteredPlant) {
    state.enteredPlant = true;
    hintEl.textContent = 'Ты у пульта. Используй 1/2/3, чтобы удерживать систему.';
    return;
  }

  if (state.stage === 3 && near(controlPanel, 7)) {
    state.reactor += 3;
    state.coolant += 2;
    state.turbine += 1;
    consume(0.4);
    clampMetrics();
  }
}

function drift(dt) {
  if (state.stage < 3) return;
  state.reactor += (Math.random() - 0.48) * 7 * dt;
  state.coolant += (Math.random() - 0.5) * 8 * dt;
  state.turbine += (Math.random() - 0.52) * 9 * dt;
  consume(1.6 * dt);
  clampMetrics();

  const safe = [state.reactor, state.coolant, state.turbine].every((v) => v >= 45 && v <= 70);
  if (safe && state.energy > 10) {
    hintEl.textContent = 'Система под контролем. Продолжай удерживать параметры!';
  }
  if (state.energy <= 0) {
    hintEl.textContent = 'Энергия закончилась. Перезагрузи страницу и начни смену заново.';
  }
}

function onControl(code) {
  if (state.stage !== 3 || !near(controlPanel, 10)) return;
  if (code === 'Digit1') state.reactor += 5;
  if (code === 'Digit2') state.coolant += 5;
  if (code === 'Digit3') state.turbine += 5;
  consume(0.8);
  clampMetrics();
}

window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'KeyE') interact();
  if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') onControl(e.code);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function bindTouchButton(btn) {
  const code = btn.dataset.key;
  if (!code) return;
  const press = (on) => {
    if (on) {
      keys.add(code);
      if (code.startsWith('Digit')) onControl(code);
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
actionBtn.addEventListener('click', interact);
actionBtn.addEventListener('touchstart', (e) => { e.preventDefault(); interact(); }, { passive: false });

function updateMovement(dt) {
  const speed = state.inCar ? 20 : player.speed;
  tmpV.set(0, 0, 0);
  if (keys.has('KeyW')) tmpV.z -= 1;
  if (keys.has('KeyS')) tmpV.z += 1;
  if (keys.has('KeyA')) tmpV.x -= 1;
  if (keys.has('KeyD')) tmpV.x += 1;
  if (tmpV.lengthSq() > 0) tmpV.normalize().multiplyScalar(speed * dt);

  player.position.add(tmpV.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
  player.position.x = THREE.MathUtils.clamp(player.position.x, -160, 160);
  player.position.z = THREE.MathUtils.clamp(player.position.z, -90, 90);

  if (state.stage === 1 && state.inCar && player.position.x > 48) {
    state.stage = 2;
    hintEl.textContent = 'Ты доехал до ЧАЭС. Подойди к проходной и нажми ACTION.';
    state.inCar = false;
  }

  if (state.stage === 2 && state.enteredPlant && near(controlPanel, 12)) {
    state.stage = 3;
  }

  if (state.stage === 3) {
    hintEl.textContent = 'Сам управляй сменой: двигайся по залу и стабилизируй 1/2/3 возле пульта.';
  }

  if (tmpV.lengthSq() > 0) consume((state.inCar ? 0.4 : 0.9) * dt);
}

function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  updateMovement(dt);
  drift(dt);

  camera.position.lerp(new THREE.Vector3(player.position.x, 2.2, player.position.z + 5.8), 0.14);
  camera.lookAt(player.position.x, 1.8, player.position.z - 4);

  updateHud();
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

updateHud();
tick();
