const SETTINGS_KEY = "vr_to_fly_settings_v2";
const INSTALLED_KEY = "vr_to_fly_installed_v2";

const DEFAULT_SETTINGS = {
  lowEndMode: true,
  renderScale: 0.85,
  stereoMode: false
};

// Каталог встроенных игр (работают сразу, даже без интернета)
const STORE_GAMES = [
  {
    id: "rings",
    title: "Полёт через кольца",
    genre: "Полёт / Аркада",
    desc: "Пролетайте сквозь неоновые кольца, двигая пальцем или мышью.",
    type: "rings"
  },
  {
    id: "shooter",
    title: "Космический тир",
    genre: "Шутер",
    desc: "Нажимайте на астероиды и цели в космосе, пока они не пролетели мимо.",
    type: "shooter"
  },
  {
    id: "tunnel",
    title: "Туннель скорости",
    genre: "Раннер",
    desc: "Держитесь в центре скоростного 3D-туннеля и набирайте очки.",
    type: "tunnel"
  }
];

function loadSettings() {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(s) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

function getInstalledIds() {
  try {
    const parsed = JSON.parse(localStorage.getItem(INSTALLED_KEY) || "null");
    if (Array.isArray(parsed)) return parsed;
  } catch {}
  return ["rings"]; // По умолчанию уже установлена 1 игра
}

function setInstalledIds(ids) {
  localStorage.setItem(INSTALLED_KEY, JSON.stringify([...new Set(ids)]));
}

// Навигация
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById("tab-" + btn.dataset.tab).classList.add("active");
    if (btn.dataset.tab === "games") renderMyGames();
    if (btn.dataset.tab === "store") renderStore();
  });
});

// Настройки
const settings = loadSettings();
const elLowEnd = document.getElementById("opt-low-end");
const elScale = document.getElementById("opt-scale");
const elScaleVal = document.getElementById("opt-scale-val");
const elStereo = document.getElementById("opt-stereo");
const elStatus = document.getElementById("settings-status");
const elHud = document.getElementById("fps-hud");

elLowEnd.checked = settings.lowEndMode;
elScale.value = settings.renderScale;
elScaleVal.textContent = String(settings.renderScale);
elStereo.checked = settings.stereoMode;

elScale.addEventListener("input", () => (elScaleVal.textContent = elScale.value));

document.getElementById("btn-save-settings").addEventListener("click", () => {
  const next = {
    lowEndMode: elLowEnd.checked,
    renderScale: Number(elScale.value),
    stereoMode: elStereo.checked
  };
  saveSettings(next);
  elHud.textContent = `Режим: ${next.lowEndMode ? "Лайт" : "Обычный"} | Scale: ${next.renderScale}x | Стерео: ${next.stereoMode ? "Да" : "Нет"}`;
  elStatus.textContent = "Сохранено!";
  setTimeout(() => (elStatus.textContent = ""), 2000);
});

function renderMyGames() {
  const box = document.getElementById("my-games-list");
  const installed = getInstalledIds();
  box.innerHTML = "";
  const list = STORE_GAMES.filter(g => installed.includes(g.id));
  if (!list.length) {
    box.innerHTML = '<div class="card"><p>Пока нет игр. Откройте вкладку <strong>Store</strong> и добавьте игры!</p></div>';
    return;
  }
  for (const game of list) {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <span class="tag">${game.genre}</span>
      <h3>${game.title}</h3>
      <p>${game.desc}</p>
      <div class="card-actions">
        <button class="primary">Играть</button>
        <button class="secondary">Удалить</button>
      </div>
    `;
    card.querySelector(".primary").onclick = () => startGame(game);
    card.querySelector(".secondary").onclick = () => {
      setInstalledIds(getInstalledIds().filter(id => id !== game.id));
      renderMyGames();
      renderStore();
    };
    box.appendChild(card);
  }
}

function renderStore() {
  const box = document.getElementById("store-list");
  const installed = getInstalledIds();
  box.innerHTML = "";
  for (const game of STORE_GAMES) {
    const isInstalled = installed.includes(game.id);
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <span class="tag">${game.genre}</span>
      <h3>${game.title}</h3>
      <p>${game.desc}</p>
      <div class="card-actions">
        <button class="${isInstalled ? "primary" : "accent"}">${isInstalled ? "Играть" : "Скачать"}</button>
      </div>
    `;
    card.querySelector("button").onclick = () => {
      if (!isInstalled) {
        setInstalledIds([...getInstalledIds(), game.id]);
        renderStore();
        renderMyGames();
      } else {
        startGame(game);
      }
    };
    box.appendChild(card);
  }
}

// --- Мини-движок игр (работает на слабых телефонах) ---
let rafId = null;
const overlay = document.getElementById("player-overlay");
const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const titleEl = document.getElementById("player-title");
const scoreEl = document.getElementById("player-score");

document.getElementById("btn-close-player").addEventListener("click", () => {
  if (rafId) cancelAnimationFrame(rafId);
  rafId = null;
  overlay.hidden = true;
});

function startGame(game) {
  const s = loadSettings();
  overlay.hidden = false;
  titleEl.textContent = game.title;
  scoreEl.textContent = "Очки: 0";

  const w = Math.max(320, Math.floor(window.innerWidth * s.renderScale));
  const h = Math.max(200, Math.floor((window.innerHeight - 52) * s.renderScale));
  canvas.width = w;
  canvas.height = h;

  let pointerX = w / 2;
  let pointerY = h / 2;
  let score = 0;

  const onMove = (e) => {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    pointerX = ((clientX - rect.left) / rect.width) * w;
    pointerY = ((clientY - rect.top) / rect.height) * h;
  };
  canvas.onpointermove = onMove;
  canvas.ontouchmove = onMove;

  const entities = [];
  if (game.type === "rings" || game.type === "tunnel") {
    for (let i = 0; i < 6; i++) {
      entities.push({
        x: (Math.random() - 0.5) * 260,
        y: (Math.random() - 0.5) * 140,
        z: 1 + i * 0.45
      });
    }
  } else {
    for (let i = 0; i < 7; i++) {
      entities.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 16 + Math.random() * 14,
        vx: (Math.random() - 0.5) * 2.2,
        vy: (Math.random() - 0.5) * 2.2
      });
    }
  }

  canvas.onpointerdown = (e) => {
    if (game.type !== "shooter") return;
    onMove(e);
    for (const t of entities) {
      if (Math.hypot(t.x - pointerX, t.y - pointerY) <= t.r + 12) {
        score += 10;
        scoreEl.textContent = "Очки: " + score;
        t.x = Math.random() * w;
        t.y = Math.random() * h;
        break;
      }
    }
  };

  function drawScene(offsetX, viewW) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(offsetX, 0, viewW, h);
    ctx.clip();
    ctx.translate(offsetX, 0);

    ctx.fillStyle = "#020617";
    ctx.fillRect(0, 0, viewW, h);

    const cx = viewW / 2;
    const cy = h / 2;

    if (game.type === "rings" || game.type === "tunnel") {
      const steerX = ((pointerX - w / 2) / (w / 2)) * 120;
      const steerY = ((pointerY - h / 2) / (h / 2)) * 80;

      for (const r of entities) {
        const scale = 1 / r.z;
        const rx = cx + (r.x - steerX) * scale;
        const ry = cy + (r.y - steerY) * scale;
        const rad = (game.type === "tunnel" ? 130 : 75) * scale;

        ctx.strokeStyle = game.type === "tunnel" ? "#38bdf8" : "#10b981";
        ctx.lineWidth = Math.max(1.5, 5 * scale);
        ctx.beginPath();
        ctx.arc(rx, ry, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Прицел / нос
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      for (const t of entities) {
        const tx = (t.x / w) * viewW;
        ctx.fillStyle = "#f59e0b";
        ctx.beginPath();
        ctx.arc(tx, t.y, t.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fde68a";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function loop() {
    if (game.type === "rings" || game.type === "tunnel") {
      for (const r of entities) {
        r.z -= 0.025;
        if (r.z < 0.22) {
          score += 5;
          scoreEl.textContent = "Очки: " + score;
          r.z = 2.8;
          r.x = (Math.random() - 0.5) * 260;
          r.y = (Math.random() - 0.5) * 140;
        }
      }
    } else {
      for (const t of entities) {
        t.x += t.vx;
        t.y += t.vy;
        if (t.x < t.r || t.x > w - t.r) t.vx *= -1;
        if (t.y < t.r || t.y > h - t.r) t.vy *= -1;
      }
    }

    if (s.stereoMode) {
      drawScene(0, w / 2);
      drawScene(w / 2, w / 2);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(w / 2 - 2, 0, 4, h);
    } else {
      drawScene(0, w);
    }

    rafId = requestAnimationFrame(loop);
  }

  rafId = requestAnimationFrame(loop);
}

renderMyGames();
renderStore();
