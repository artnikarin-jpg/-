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

const stageText = [
  'Цель: выйдите из квартиры через дверь.',
  'Цель: подойдите к машине и начните поездку.',
  'Цель: доезжайте до ЧАЭС и зайдите на станцию.',
  'Цель: стабилизируйте параметры у пульта (1/2/3).',
  'Смена выполнена. Система под контролем.',
];

const state = {
  stage: 0,
  energy: 100,
  reactor: 52,
  coolant: 50,
  turbine: 48,
  outside: false,
  inCar: false,
  insidePlant: false,
};

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gameCanvas'), antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a1421);
scene.fog = new THREE.Fog(0x0a1421, 80, 280);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 500);

scene.add(new THREE.HemisphereLight(0xb7deff, 0x27372f, 0.52));
const sun = new THREE.DirectionalLight(0xffffff, 0.95);
sun.position.set(35, 50, 20);
sun.castShadow = true;
scene.add(sun);

const clock = new THREE.Clock();
const keys = new Set();
let dragging = false;
let lx = 0;
let ly = 0;

const player = {
  pos: new THREE.Vector3(-40, 1.7, 0),
  yaw: Math.PI / 2,
  pitch: 0,
  speed: 5.8,
};

const tmp = {
  mv: new THREE.Vector3(),
  fw: new THREE.Vector3(),
  rt: new THREE.Vector3(),
};

function clamp100(v) {
  return Math.max(0, Math.min(100, v));
}

function makeBox(size, color, pos, roughness = 0.8) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(size[0], size[1], size[2]),
    new THREE.MeshStandardMaterial({ color, roughness })
  );
  m.position.set(pos[0], pos[1], pos[2]);
  m.castShadow = true;
  m.receiveShadow = true;
  scene.add(m);
  return m;
}

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(460, 320),
  new THREE.MeshStandardMaterial({ color: 0x364753, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// outside
makeBox([26, 14, 18], 0x5b6779, [-40, 7, 0]);
const car = makeBox([4.5, 1.3, 2.2], 0x7e2020, [-10, 0.75, 20], 0.55);
makeBox([2.6, 0.7, 2], 0x481616, [-10, 1.55, 20], 0.55);
makeBox([62, 24, 34], 0x727b84, [98, 12, 0]);
const stationDoor = makeBox([6, 4, 0.5], 0x1a3043, [67, 2, 17]);
const controlPanel = makeBox([6, 2.2, 1.5], 0x264a67, [110, 1.1, 6]);

// apartment interior
const room = { x: -40, z: 0, w: 10, d: 8, h: 3.2 };
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(room.w, room.d),
  new THREE.MeshStandardMaterial({ color: 0x7f6a4f, roughness: 0.95 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.set(room.x, 0.01, room.z);
scene.add(floor);

const ceil = new THREE.Mesh(
  new THREE.PlaneGeometry(room.w, room.d),
  new THREE.MeshStandardMaterial({ color: 0xdadfe7, roughness: 0.9 })
);
ceil.rotation.x = Math.PI / 2;
ceil.position.set(room.x, room.h, room.z);
scene.add(ceil);

makeBox([room.w, room.h, 0.2], 0xdde0e5, [room.x, room.h / 2, room.z - room.d / 2]);
makeBox([room.w, room.h, 0.2], 0xdde0e5, [room.x, room.h / 2, room.z + room.d / 2]);
makeBox([0.2, room.h, room.d], 0xd4dae2, [room.x - room.w / 2, room.h / 2, room.z]);
makeBox([0.2, room.h, 2.6], 0xd4dae2, [room.x + room.w / 2, room.h / 2, room.z - 2.7]);
makeBox([0.2, room.h, 2.6], 0xd4dae2, [room.x + room.w / 2, room.h / 2, room.z + 2.7]);
const apartmentDoor = makeBox([0.2, 2.5, 2.2], 0x694b2e, [room.x + room.w / 2, 1.25, room.z]);

makeBox([2.2, 0.8, 0.8], 0x4a6682, [room.x - 2.4, 0.4, -2.1]);
makeBox([1.4, 0.7, 2.2], 0x6d513a, [room.x + 1.8, 0.35, 2.2]);
makeBox([0.9, 1.4, 0.9], 0x5a4332, [room.x + 3.2, 0.7, -2.4]);

const roomLight = new THREE.PointLight(0xfff2cf, 1.0, 13);
roomLight.position.set(room.x, 2.6, room.z);
scene.add(roomLight);

function setHint(text) {
  ui.hint.textContent = text;
}

function stability() {
  const safe = [state.reactor, state.coolant, state.turbine].filter((v) => v >= 45 && v <= 70).length;
  return Math.round((safe / 3) * 100);
}

function updateHUD() {
  ui.objective.textContent = stageText[state.stage] ?? stageText[4];
  ui.energy.textContent = `${Math.round(state.energy)}%`;
  ui.reactor.textContent = `${Math.round(state.reactor)}%`;
  ui.coolant.textContent = `${Math.round(state.coolant)}%`;
  ui.turbine.textContent = `${Math.round(state.turbine)}%`;
  ui.stability.textContent = `${stability()}%`;
}

function distTo(obj) {
  return player.pos.distanceTo(obj.position);
}

function spend(v) {
  state.energy = clamp100(state.energy - v);
}

function look(dx, dy) {
  const speed = 0.003;
  player.yaw -= dx * speed;
  player.pitch = THREE.MathUtils.clamp(player.pitch - dy * speed, -1.35, 1.35);
}

function exitApartment() {
  state.outside = true;
  state.stage = 1;
  player.pos.set(-32, 1.7, 10);
  player.yaw = -0.4;
  setHint('Вы на улице. Идите к машине и нажмите ACTION.');
}

function interact() {
  if (state.stage === 0 && distTo(apartmentDoor) <= 2.2) {
    exitApartment();
    return;
  }

  if (state.stage === 1 && distTo(car) <= 4.4 && !state.inCar) {
    state.inCar = true;
    state.stage = 2;
    setHint('Вы в машине. Двигайтесь вперёд до ЧАЭС.');
    return;
  }

  if (state.stage === 2 && distTo(stationDoor) <= 6 && !state.insidePlant) {
    state.insidePlant = true;
    state.stage = 3;
    setHint('Вы на станции. Подойдите к пульту и стабилизируйте систему 1/2/3.');
    return;
  }

  if (state.stage >= 3 && distTo(controlPanel) <= 8) {
    state.reactor = clamp100(state.reactor + 2);
    state.coolant = clamp100(state.coolant + 1);
    state.turbine = clamp100(state.turbine + 1);
    spend(0.3);
  }
}

function control(code) {
  if (state.stage < 3 || distTo(controlPanel) > 10) return;
  if (code === 'Digit1') state.reactor = clamp100(state.reactor + 5);
  if (code === 'Digit2') state.coolant = clamp100(state.coolant + 5);
  if (code === 'Digit3') state.turbine = clamp100(state.turbine + 5);
  spend(0.65);
}

function constrainInsideApartment() {
  if (state.outside) return;
  player.pos.x = THREE.MathUtils.clamp(player.pos.x, room.x - room.w / 2 + 0.4, room.x + room.w / 2 - 0.4);
  player.pos.z = THREE.MathUtils.clamp(player.pos.z, room.z - room.d / 2 + 0.4, room.z + room.d / 2 - 0.4);
}

function updateMovement(dt) {
  tmp.mv.set(0, 0, 0);
  if (keys.has('KeyW')) tmp.mv.z += 1;
  if (keys.has('KeyS')) tmp.mv.z -= 1;
  if (keys.has('KeyA')) tmp.mv.x -= 1;
  if (keys.has('KeyD')) tmp.mv.x += 1;

  tmp.fw.set(Math.sin(player.yaw), 0, Math.cos(player.yaw));
  tmp.rt.set(tmp.fw.z, 0, -tmp.fw.x);

  const speed = state.inCar ? 16 : player.speed;
  if (tmp.mv.lengthSq() > 0) {
    tmp.mv.normalize();
    const step = new THREE.Vector3();
    step.addScaledVector(tmp.fw, tmp.mv.z * speed * dt);
    step.addScaledVector(tmp.rt, tmp.mv.x * speed * dt);
    player.pos.add(step);
    spend((state.inCar ? 0.35 : 0.75) * dt);
  }

  if (state.outside) {
    player.pos.x = THREE.MathUtils.clamp(player.pos.x, -180, 180);
    player.pos.z = THREE.MathUtils.clamp(player.pos.z, -120, 120);
  }

  constrainInsideApartment();

  if (state.stage === 2 && state.inCar && player.pos.x > 66) {
    state.inCar = false;
    setHint('Вы доехали до ЧАЭС. Подойдите к входу и нажмите ACTION.');
  }
}

function updateReactor(dt) {
  if (state.stage < 3) return;

  state.reactor = clamp100(state.reactor + (Math.random() - 0.49) * 8 * dt);
  state.coolant = clamp100(state.coolant + (Math.random() - 0.5) * 9 * dt);
  state.turbine = clamp100(state.turbine + (Math.random() - 0.52) * 8 * dt);
  spend(1.1 * dt);

  if (stability() === 100 && state.energy > 15) {
    state.stage = 4;
    setHint('Отличная работа! Параметры стабилизированы.');
  }
  if (state.energy <= 0) {
    setHint('Энергия закончилась. Перезагрузите страницу и начните новую смену.');
  }
}

function updateCamera() {
  const eye = new THREE.Vector3(player.pos.x, 1.65, player.pos.z);
  const lookDir = new THREE.Vector3(
    Math.sin(player.yaw) * Math.cos(player.pitch),
    Math.sin(player.pitch),
    Math.cos(player.yaw) * Math.cos(player.pitch)
  );
  camera.position.copy(eye);
  camera.lookAt(eye.clone().add(lookDir));
}

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  updateMovement(dt);
  updateReactor(dt);
  updateCamera();
  updateHUD();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

renderer.domElement.addEventListener('mousedown', (e) => {
  dragging = true;
  lx = e.clientX;
  ly = e.clientY;
});
window.addEventListener('mouseup', () => { dragging = false; });
window.addEventListener('mousemove', (e) => {
  if (!dragging) return;
  look(e.clientX - lx, e.clientY - ly);
  lx = e.clientX;
  ly = e.clientY;
});

renderer.domElement.addEventListener('touchstart', (e) => {
  const t = e.touches[0];
  dragging = true;
  lx = t.clientX;
  ly = t.clientY;
}, { passive: true });
renderer.domElement.addEventListener('touchmove', (e) => {
  if (!dragging) return;
  const t = e.touches[0];
  look(t.clientX - lx, t.clientY - ly);
  lx = t.clientX;
  ly = t.clientY;
}, { passive: true });
renderer.domElement.addEventListener('touchend', () => { dragging = false; }, { passive: true });

window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'KeyE') interact();
  if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') control(e.code);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

function bindButton(btn) {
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

document.querySelectorAll('[data-key]').forEach(bindButton);
ui.actionBtn.addEventListener('click', interact);
ui.actionBtn.addEventListener('touchstart', (e) => { e.preventDefault(); interact(); }, { passive: false });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

setHint('Осмотритесь по сторонам мышью или свайпом. Действуйте самостоятельно.');
updateHUD();
frame();
