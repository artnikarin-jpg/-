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

const game = {
  stage: 0,
  energy: 100,
  reactor: 50,
  coolant: 50,
  turbine: 50,
  inCar: false,
  checkpointPlant: false,
  finished: false,
};

const textByStage = [
  'Цель: выйдите из квартиры и подойдите к машине.',
  'Цель: сядьте в машину и доезжайте до ЧАЭС.',
  'Цель: пройдите через вход на станцию и подойдите к пульту.',
  'Цель: удерживайте параметры в диапазоне 45–70%.',
  'Смена завершена. Можно продолжить свободное управление.',
];

const renderer = new THREE.WebGLRenderer({
  canvas: document.getElementById('gameCanvas'),
  antialias: true,
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a1422);
scene.fog = new THREE.Fog(0x0a1422, 80, 260);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(-12, 2.2, 18);

scene.add(new THREE.HemisphereLight(0xa8d4ff, 0x1c3120, 0.85));
const sun = new THREE.DirectionalLight(0xffffff, 0.95);
sun.position.set(35, 40, 22);
sun.castShadow = true;
scene.add(sun);

const world = new THREE.Group();
scene.add(world);

function createBox({ size, color, position }) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(size[0], size[1], size[2]),
    new THREE.MeshStandardMaterial({ color, roughness: 0.75 })
  );
  mesh.position.set(position[0], position[1], position[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  world.add(mesh);
  return mesh;
}

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(420, 280),
  new THREE.MeshStandardMaterial({ color: 0x334550, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
world.add(ground);

createBox({ size: [24, 12, 16], color: 0x5f6d81, position: [-40, 6, 0] });
const apartmentDoor = createBox({ size: [1.8, 3, 0.3], color: 0x1f334c, position: [-31.1, 1.5, 7.85] });

const carBody = createBox({ size: [4.6, 1.3, 2.2], color: 0x7e2121, position: [-12, 0.75, 20] });
createBox({ size: [2.6, 0.7, 2], color: 0x431818, position: [-12, 1.55, 20] });

createBox({ size: [60, 24, 34], color: 0x727b84, position: [95, 12, 0] });
const stationGate = createBox({ size: [6, 4, 0.5], color: 0x1c2f41, position: [65, 2, 17] });
const controlPanel = createBox({ size: [5.5, 2, 1.4], color: 0x26445f, position: [106, 1, 6] });

const player = {
  position: new THREE.Vector3(-34, 1.7, 7),
  baseSpeed: 10,
};

const keys = new Set();
const clock = new THREE.Clock();
const walkDir = new THREE.Vector3();

function clamp01(value) {
  return Math.max(0, Math.min(100, value));
}

function distanceTo(mesh) {
  return player.position.distanceTo(mesh.position);
}

function consumeEnergy(value) {
  game.energy = clamp01(game.energy - value);
}

function stabilityPercent() {
  const safeCount = [game.reactor, game.coolant, game.turbine].filter((v) => v >= 45 && v <= 70).length;
  return Math.round((safeCount / 3) * 100);
}

function updateHUD() {
  ui.objective.textContent = textByStage[game.stage];
  ui.energy.textContent = `${Math.round(game.energy)}%`;
  ui.reactor.textContent = `${Math.round(game.reactor)}%`;
  ui.coolant.textContent = `${Math.round(game.coolant)}%`;
  ui.turbine.textContent = `${Math.round(game.turbine)}%`;
  ui.stability.textContent = `${stabilityPercent()}%`;
}

function setHint(text) {
  ui.hint.textContent = text;
}

function applyDrift(delta) {
  if (game.stage < 3 || game.finished) return;

  game.reactor = clamp01(game.reactor + (Math.random() - 0.48) * 8 * delta);
  game.coolant = clamp01(game.coolant + (Math.random() - 0.5) * 8 * delta);
  game.turbine = clamp01(game.turbine + (Math.random() - 0.52) * 9 * delta);

  consumeEnergy(1.2 * delta);

  if (stabilityPercent() === 100 && game.energy > 20) {
    game.finished = true;
    game.stage = 4;
    setHint('Отлично! Параметры стабильны. Вы успешно завершили смену.');
  }

  if (game.energy <= 0) {
    setHint('Энергия закончилась. Обновите страницу и начните заново.');
  }
}

function interact() {
  if (game.stage === 0 && distanceTo(apartmentDoor) < 4.8) {
    game.stage = 1;
    setHint('Подойдите к машине и нажмите ACTION, чтобы сесть.');
    return;
  }

  if (game.stage === 1 && distanceTo(carBody) < 5.5 && !game.inCar) {
    game.inCar = true;
    setHint('Вы в машине. Удерживайте W/▲ и двигайтесь в сторону станции.');
    return;
  }

  if (game.stage === 2 && distanceTo(stationGate) < 6 && !game.checkpointPlant) {
    game.checkpointPlant = true;
    setHint('Вход выполнен. Подойдите к пульту и управляйте параметрами 1/2/3.');
    return;
  }

  if (game.stage >= 3 && distanceTo(controlPanel) < 8) {
    game.reactor = clamp01(game.reactor + 2);
    game.coolant = clamp01(game.coolant + 1);
    game.turbine = clamp01(game.turbine + 1);
    consumeEnergy(0.3);
  }
}

function controlParameter(code) {
  if (game.stage < 3 || distanceTo(controlPanel) > 10) return;

  if (code === 'Digit1') game.reactor = clamp01(game.reactor + 5);
  if (code === 'Digit2') game.coolant = clamp01(game.coolant + 5);
  if (code === 'Digit3') game.turbine = clamp01(game.turbine + 5);

  consumeEnergy(0.7);
}

function updateMovement(delta) {
  const speed = game.inCar ? 20 : player.baseSpeed;
  walkDir.set(0, 0, 0);

  if (keys.has('KeyW')) walkDir.z -= 1;
  if (keys.has('KeyS')) walkDir.z += 1;
  if (keys.has('KeyA')) walkDir.x -= 1;
  if (keys.has('KeyD')) walkDir.x += 1;

  if (walkDir.lengthSq() > 0) {
    walkDir.normalize().multiplyScalar(speed * delta);
    player.position.add(walkDir);
    consumeEnergy((game.inCar ? 0.4 : 0.8) * delta);
  }

  player.position.x = THREE.MathUtils.clamp(player.position.x, -180, 180);
  player.position.z = THREE.MathUtils.clamp(player.position.z, -120, 120);

  if (game.stage === 1 && game.inCar && player.position.x > 63) {
    game.stage = 2;
    game.inCar = false;
    setHint('Вы доехали до ЧАЭС. Подойдите к входу и нажмите ACTION.');
  }

  if (game.stage === 2 && game.checkpointPlant && distanceTo(controlPanel) < 12) {
    game.stage = 3;
    setHint('Началась работа на пульте. Поддерживайте параметры в норме.');
  }
}

function updateCamera() {
  camera.position.lerp(new THREE.Vector3(player.position.x, 2.3, player.position.z + 6), 0.12);
  camera.lookAt(player.position.x, 1.7, player.position.z - 4);
}

function frame() {
  const delta = Math.min(clock.getDelta(), 0.05);
  updateMovement(delta);
  applyDrift(delta);
  updateCamera();
  updateHUD();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

function bindVirtualButton(button) {
  const code = button.dataset.key;
  if (!code) return;

  const setPressed = (pressed) => {
    if (pressed) {
      keys.add(code);
      if (code.startsWith('Digit')) controlParameter(code);
    } else {
      keys.delete(code);
    }
  };

  button.addEventListener('touchstart', (event) => {
    event.preventDefault();
    setPressed(true);
  }, { passive: false });
  button.addEventListener('touchend', () => setPressed(false));
  button.addEventListener('mousedown', () => setPressed(true));
  button.addEventListener('mouseup', () => setPressed(false));
  button.addEventListener('mouseleave', () => setPressed(false));
}

window.addEventListener('keydown', (event) => {
  keys.add(event.code);
  if (event.code === 'KeyE') interact();
  if (event.code === 'Digit1' || event.code === 'Digit2' || event.code === 'Digit3') {
    controlParameter(event.code);
  }
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

document.querySelectorAll('[data-key]').forEach(bindVirtualButton);
ui.actionBtn.addEventListener('click', interact);
ui.actionBtn.addEventListener('touchstart', (event) => {
  event.preventDefault();
  interact();
}, { passive: false });

updateHUD();
frame();
