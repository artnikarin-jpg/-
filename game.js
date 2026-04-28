const scene = document.getElementById('scene');
const actions = document.getElementById('actions');
const stageName = document.getElementById('stageName');
const energyText = document.getElementById('energy');
const progressBar = document.getElementById('progressBar');

const state = {
  stage: 0,
  energy: 100,
  distance: 0,
  shift: 0,
  reactor: 58,
  coolant: 50,
  turbine: 52,
  alerts: 0,
};

const stages = ['Квартира', 'Дорога', 'Проходная ЧАЭС', 'Пульт управления'];

function clamp(v) {
  return Math.min(100, Math.max(0, v));
}

function updateHud() {
  stageName.textContent = stages[state.stage];
  energyText.textContent = state.energy;
  progressBar.style.width = `${(state.stage / (stages.length - 1)) * 100}%`;
}

function setActions(list) {
  actions.innerHTML = '';
  list.forEach((item) => {
    const btn = document.createElement('button');
    btn.textContent = item.label;
    btn.addEventListener('click', item.onClick);
    actions.appendChild(btn);
  });
}

function spendEnergy(amount) {
  state.energy = clamp(state.energy - amount);
  updateHud();
}

function renderApartment() {
  scene.innerHTML = `
    <h2>Утро в Припяти</h2>
    <p>Ты управляющий смены. Нужно быстро собраться, выйти из квартиры и не опоздать на ЧАЭС.</p>
    <p class="tip">Выбери действия и сохрани энергию к началу смены.</p>
  `;
  setActions([
    {
      label: 'Собрать документы и ключи (-5% энергии)',
      onClick: () => {
        spendEnergy(5);
        state.stage = 1;
        updateHud();
        renderRoad();
      },
    },
    {
      label: 'Выйти без подготовки (-0% энергии, +1 тревога)',
      onClick: () => {
        state.alerts += 1;
        state.stage = 1;
        updateHud();
        renderRoad();
      },
    },
  ]);
}

function renderRoad() {
  scene.innerHTML = `
    <h2>Поездка до станции</h2>
    <p>Садишься в авто. До ЧАЭС примерно 18 км.</p>
    <p>Дистанция: <strong>${state.distance} / 18 км</strong></p>
    <p class="tip">Нажимай «Ехать аккуратно» или «Ускориться». Аккуратная езда экономит силы.</p>
  `;

  if (state.distance >= 18) {
    state.stage = 2;
    updateHud();
    renderGate();
    return;
  }

  setActions([
    {
      label: 'Ехать аккуратно (+4 км, -3% энергии)',
      onClick: () => {
        state.distance += 4;
        spendEnergy(3);
        renderRoad();
      },
    },
    {
      label: 'Ускориться (+6 км, -7% энергии)',
      onClick: () => {
        state.distance += 6;
        spendEnergy(7);
        if (Math.random() > 0.68) state.alerts += 1;
        renderRoad();
      },
    },
  ]);
}

function renderGate() {
  scene.innerHTML = `
    <h2>Проходная ЧАЭС</h2>
    <p>Ты прибыл на станцию. Нужно зайти внутрь и принять смену.</p>
    <p>Тревожные отметки перед сменой: <strong>${state.alerts}</strong></p>
    <p class="tip">Внимательно прими журнал, чтобы на пульте было меньше проблем.</p>
  `;

  setActions([
    {
      label: 'Проверить журнал смены (-4% энергии)',
      onClick: () => {
        spendEnergy(4);
        state.reactor += 4;
        state.coolant += 2;
        state.turbine += 2;
        state.stage = 3;
        updateHud();
        renderControlRoom();
      },
    },
    {
      label: 'Сразу к пульту (+1 тревога)',
      onClick: () => {
        state.alerts += 1;
        state.stage = 3;
        updateHud();
        renderControlRoom();
      },
    },
  ]);
}

function meterLine(label, value) {
  const level = clamp(value);
  return `
    <div class="stat">
      <span>${label}</span>
      <div class="meter"><div style="width:${level}%; background:${level < 35 || level > 75 ? 'var(--warn)' : 'var(--ok)'}"></div></div>
      <strong>${Math.round(level)}%</strong>
    </div>
  `;
}

function stabilizationStep() {
  state.shift += 1;

  const drift = () => Math.round((Math.random() - 0.5) * 10);
  state.reactor = clamp(state.reactor + drift() - state.alerts * 2 + 3);
  state.coolant = clamp(state.coolant + drift() + 2);
  state.turbine = clamp(state.turbine + drift() + 1);

  spendEnergy(4);

  if (state.shift >= 6) {
    renderFinish();
  } else {
    renderControlRoom();
  }
}

function renderControlRoom() {
  scene.innerHTML = `
    <h2>Пульт управления</h2>
    <p>Следи за параметрами и удерживай их в безопасной зоне 35–75%.</p>
    <div class="stats">
      ${meterLine('Реактор', state.reactor)}
      ${meterLine('Охлаждение', state.coolant)}
      ${meterLine('Турбина', state.turbine)}
    </div>
    <p>Такт смены: <strong>${state.shift} / 6</strong></p>
  `;

  setActions([
    {
      label: 'Опустить стержни (+8 реактору стабильности, -5% энергии)',
      onClick: () => {
        state.reactor = clamp(state.reactor + 8);
        spendEnergy(5);
        stabilizationStep();
      },
    },
    {
      label: 'Увеличить подачу воды (+10 к охлаждению, -5% энергии)',
      onClick: () => {
        state.coolant = clamp(state.coolant + 10);
        spendEnergy(5);
        stabilizationStep();
      },
    },
    {
      label: 'Сбалансировать турбину (+8 к турбине, -5% энергии)',
      onClick: () => {
        state.turbine = clamp(state.turbine + 8);
        spendEnergy(5);
        stabilizationStep();
      },
    },
  ]);
}

function scoreSafety() {
  const values = [state.reactor, state.coolant, state.turbine];
  return values.reduce((sum, value) => {
    const inRange = value >= 35 && value <= 75;
    return sum + (inRange ? 1 : 0);
  }, 0);
}

function renderFinish() {
  const safe = scoreSafety();
  const success = safe >= 2 && state.energy > 0;

  scene.innerHTML = `
    <h2>${success ? 'Смена прошла успешно' : 'Смена напряжённая'}</h2>
    <p>${success ? 'Ты доехал, принял смену и удержал станцию в контроле.' : 'Ты доехал до ЧАЭС, но часть параметров ушла из безопасной зоны.'}</p>
    <p>Энергия к концу смены: <strong>${state.energy}%</strong></p>
    <p>Безопасных параметров: <strong>${safe}/3</strong></p>
    <p class="tip">Попробуй ещё раз и улучшай маршрут и решения.</p>
  `;

  setActions([
    {
      label: 'Начать заново',
      onClick: () => window.location.reload(),
    },
  ]);
}

updateHud();
renderApartment();
