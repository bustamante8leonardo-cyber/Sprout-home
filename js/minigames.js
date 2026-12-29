// ==========================================
// LOS 4 MINIJUEGOS DE 30 SEGUNDOS (v1.2.0)
// ==========================================

const MG_DURATION = 30;
let mgActive = null;
let mgLoopId = null;
let mgTimerId = null;
let mgTimeLeft = MG_DURATION;
let mgScore = 0;
let mgExtra = 0;

function startMinigame(type) {
  if (isResting()) {
    setDialog(`Está descansando. Faltan ${formatMs(state.restEndTime - Date.now())}.`);
    return;
  }

  if (type === "bath") {
    const elapsed = Date.now() - (state.lastBathTime || 0);
    if (elapsed < BATH_COOLDOWN_MS) {
      setDialog(`Ya está limpito. Podés volver a bañarlo en ${formatMs(BATH_COOLDOWN_MS - elapsed)}.`);
      return;
    }
  } else {
    if (state.energy < 15) {
      setDialog("No tienes suficiente Energía (necesitas 15%). ¡Ponlo a descansar!");
      return;
    }
    state.energy = clamp(state.energy - 15, 0, 100);
    state.hunger = clamp(state.hunger - 6, 0, 100);
    saveGame();
    renderUI();
  }

  mgActive = type;
  mgTimeLeft = MG_DURATION;
  mgScore = 0;
  mgExtra = 0;

  const modal = document.getElementById("minigame-modal");
  const titleEl = document.getElementById("mg-title");
  const hintEl = document.getElementById("mg-hint");
  modal.classList.remove("hidden");

  if (type === "berries") {
    titleEl.textContent = "🍓 Lluvia de Bayas (SPD)";
    hintEl.textContent = "Desliza el dedo para atrapar 🍓 y esquivar 🐝";
    runBerriesGame();
  } else if (type === "log") {
    titleEl.textContent = "🪵 Golpe al Tronco (ATK)";
    hintEl.textContent = "Toca la pantalla cuando la barra pase por el VERDE";
    runLogGame();
  } else if (type === "rocks") {
    titleEl.textContent = "🪨 Guardia de Rocas (DEF)";
    hintEl.textContent = "Toca IZQUIERDA o DERECHA para bloquear las rocas";
    runRocksGame();
  } else if (type === "bath") {
    titleEl.textContent = "🫧 Baño y Cepillado";
    hintEl.textContent = "Frota o toca las manchas de lodo para limpiarlas";
    runBathGame();
  }

  updateMgHUD();
  clearInterval(mgTimerId);
  mgTimerId = setInterval(() => {
    mgTimeLeft -= 1;
    updateMgHUD();
    if (mgTimeLeft <= 0) finishMinigame(true);
  }, 1000);
}

function updateMgHUD() {
  document.getElementById("mg-timer").textContent = `⏱️ ${mgTimeLeft}s`;
  document.getElementById("mg-score").textContent = `Pts: ${mgScore}`;
}

function finishMinigame(giveRewards) {
  cancelAnimationFrame(mgLoopId);
  clearInterval(mgTimerId);
  const canvas = document.getElementById("mg-canvas");
  canvas.onpointerdown = null;
  canvas.onpointermove = null;

  document.getElementById("minigame-modal").classList.add("hidden");

  if (giveRewards && mgActive) {
    const mapStat = { berries: "spd", log: "atk", rocks: "def", bath: "bath" };
    const msg = applyMinigameReward(mapStat[mgActive], mgScore, mgExtra);
    setDialog(msg);
  } else {
    setDialog("Saliste del minijuego antes de terminar.");
  }

  mgActive = null;
  renderUI();
}

// ------------------------------------------
// 1. LLUVIA DE BAYAS (SPD)
// ------------------------------------------
function runBerriesGame() {
  const canvas = document.getElementById("mg-canvas");
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  const emoji = (EVOLUTIONS[state.species] || EVOLUTIONS.sprout).emoji;

  let playerX = W / 2;
  let items = [];
  let spawnCounter = 0;
  let flashRed = 0;

  function movePlayer(e) {
    const rect = canvas.getBoundingClientRect();
    playerX = clamp((e.clientX - rect.left) * (W / rect.width), 24, W - 24);
  }

  canvas.onpointerdown = movePlayer;
  canvas.onpointermove = (e) => {
    if (e.buttons > 0 || e.pointerType === "touch") movePlayer(e);
  };

  function loop() {
    ctx.fillStyle = "#b8e994";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#78e08f";
    ctx.fillRect(0, H - 46, W, 46);

    if (flashRed > 0) {
      ctx.fillStyle = "rgba(217, 83, 79, 0.35)";
      ctx.fillRect(0, 0, W, H);
      flashRed--;
    }

    spawnCounter++;
    if (spawnCounter >= 28) {
      spawnCounter = 0;
      items.push({
        x: 20 + Math.random() * (W - 40),
        y: -15,
        speed: 2.3 + Math.random() * 1.8,
        type: Math.random() < 0.28 ? "wasp" : "berry"
      });
    }

    ctx.font = "34px serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(emoji, playerX, H - 30);

    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.y += it.speed;
      ctx.font = "24px serif";
      ctx.fillText(it.type === "berry" ? "🍓" : "🐝", it.x, it.y);

      if (it.y > H - 52 && it.y < H - 10 && Math.abs(it.x - playerX) < 28) {
        if (it.type === "berry") {
          mgScore += 2;
          mgExtra += 1;
        } else {
          mgScore = Math.max(0, mgScore - 3);
          flashRed = 10;
        }
        updateMgHUD();
        items.splice(i, 1);
        continue;
      }
      if (it.y > H + 20) items.splice(i, 1);
    }

    mgLoopId = requestAnimationFrame(loop);
  }
  mgLoopId = requestAnimationFrame(loop);
}

// ------------------------------------------
// 2. GOLPE AL TRONCO (ATK)
// ------------------------------------------
function runLogGame() {
  const canvas = document.getElementById("mg-canvas");
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  const emoji = (EVOLUTIONS[state.species] || EVOLUTIONS.sprout).emoji;

  let cursor = 0.5, dir = 1, speed = 0.018;
  let zoneCenter = 0.5, zoneWidth = 0.24;
  let shake = 0, feedbackText = "", feedbackColor = "#222", feedbackTimer = 0;

  canvas.onpointerdown = () => {
    const dist = Math.abs(cursor - zoneCenter);
    if (dist <= 0.045) {
      mgScore += 3;
      feedbackText = "¡CRÍTICO! +3";
      feedbackColor = "#d35400";
      shake = 10;
      speed = Math.min(0.036, speed + 0.0015);
      zoneCenter = 0.25 + Math.random() * 0.5;
    } else if (dist <= zoneWidth / 2) {
      mgScore += 1;
      feedbackText = "¡BIEN! +1";
      feedbackColor = "#27ae60";
      shake = 6;
      speed = Math.min(0.034, speed + 0.001);
      zoneCenter = 0.25 + Math.random() * 0.5;
    } else {
      feedbackText = "¡FALLO!";
      feedbackColor = "#c0392b";
      speed = Math.max(0.016, speed - 0.002);
    }
    feedbackTimer = 25;
    updateMgHUD();
  };

  function loop() {
    ctx.fillStyle = "#f6e58d";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#badc58";
    ctx.fillRect(0, H - 105, W, 105);

    cursor += speed * dir;
    if (cursor >= 1) { cursor = 1; dir = -1; }
    if (cursor <= 0) { cursor = 0; dir = 1; }

    const shakeX = shake > 0 ? (Math.random() - 0.5) * 10 : 0;
    if (shake > 0) shake--;

    ctx.font = "46px serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(emoji, W * 0.32 + (shake > 0 ? 12 : 0), H * 0.45);
    ctx.font = "54px serif";
    ctx.fillText("🪵", W * 0.68 + shakeX, H * 0.45);

    if (feedbackTimer > 0) {
      ctx.font = "bold 20px monospace";
      ctx.fillStyle = feedbackColor;
      ctx.fillText(feedbackText, W / 2, H * 0.2);
      feedbackTimer--;
    }

    const barX = 24, barY = H - 56, barW = W - 48, barH = 26;
    ctx.fillStyle = "#2c3e50";
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = "#2ecc71";
    ctx.fillRect(barX + (zoneCenter - zoneWidth / 2) * barW, barY, zoneWidth * barW, barH);
    ctx.fillStyle = "#f1c40f";
    ctx.fillRect(barX + (zoneCenter - 0.045) * barW, barY, 0.09 * barW, barH);

    const curX = barX + cursor * barW;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(curX - 3, barY - 4, 6, barH + 8);
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 2;
    ctx.strokeRect(curX - 3, barY - 4, 6, barH + 8);

    mgLoopId = requestAnimationFrame(loop);
  }
  mgLoopId = requestAnimationFrame(loop);
}

// ------------------------------------------
// 3. GUARDIA DE ROCAS (DEF)
// ------------------------------------------
function runRocksGame() {
  const canvas = document.getElementById("mg-canvas");
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  const emoji = (EVOLUTIONS[state.species] || EVOLUTIONS.sprout).emoji;

  let guardLane = 0; // 0 = izquierda, 1 = derecha
  let rocks = [];
  let spawnCounter = 0;
  let flashRed = 0;

  canvas.onpointerdown = (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (W / rect.width);
    guardLane = x < W / 2 ? 0 : 1;
  };

  function loop() {
    ctx.fillStyle = "#d1ccc0";
    ctx.fillRect(0, 0, W, H);
    // Línea divisoria de carriles
    ctx.strokeStyle = "rgba(0,0,0,0.15)";
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(W / 2, 0);
    ctx.lineTo(W / 2, H);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#84817a";
    ctx.fillRect(0, H - 55, W, 55);

    if (flashRed > 0) {
      ctx.fillStyle = "rgba(217, 83, 79, 0.35)";
      ctx.fillRect(0, 0, W, H);
      flashRed--;
    }

    spawnCounter++;
    if (spawnCounter >= 38) {
      spawnCounter = 0;
      rocks.push({
        lane: Math.random() < 0.5 ? 0 : 1,
        y: -20,
        speed: 2.6 + Math.random() * 1.5
      });
    }

    const shieldX = guardLane === 0 ? W * 0.25 : W * 0.75;
    ctx.font = "34px serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(emoji, W / 2, H - 30);
    ctx.font = "32px serif";
    ctx.fillText("🛡️", shieldX, H - 72);

    for (let i = rocks.length - 1; i >= 0; i--) {
      const r = rocks[i];
      r.y += r.speed;
      const rx = r.lane === 0 ? W * 0.25 : W * 0.75;
      ctx.font = "28px serif";
      ctx.fillText("🪨", rx, r.y);

      if (r.y >= H - 86 && r.y <= H - 56 && r.lane === guardLane) {
        mgScore += 2;
        updateMgHUD();
        rocks.splice(i, 1);
        continue;
      }
      if (r.y > H - 40) {
        mgScore = Math.max(0, mgScore - 1);
        flashRed = 10;
        updateMgHUD();
        rocks.splice(i, 1);
      }
    }

    mgLoopId = requestAnimationFrame(loop);
  }
  mgLoopId = requestAnimationFrame(loop);
}

// ------------------------------------------
// 4. BAÑO Y CEPILLADO (Felicidad / Energía)
// ------------------------------------------
function runBathGame() {
  const canvas = document.getElementById("mg-canvas");
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  const emoji = (EVOLUTIONS[state.species] || EVOLUTIONS.sprout).emoji;

  let spots = [];
  let bubbles = [];
  let spawnCounter = 0;

  function addSpot() {
    if (spots.length >= 6) return;
    spots.push({
      x: W * 0.25 + Math.random() * (W * 0.5),
      y: H * 0.25 + Math.random() * (H * 0.5),
      hp: 3
    });
  }
  addSpot();
  addSpot();
  addSpot();

  function scrub(e) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (W / rect.width);
    const y = (e.clientY - rect.top) * (H / rect.height);
    bubbles.push({ x, y, life: 18 });

    for (let i = spots.length - 1; i >= 0; i--) {
      const s = spots[i];
      if (Math.hypot(s.x - x, s.y - y) < 30) {
        s.hp -= 1;
        if (s.hp <= 0) {
          mgScore += 2;
          updateMgHUD();
          spots.splice(i, 1);
        }
      }
    }
  }

  canvas.onpointerdown = scrub;
  canvas.onpointermove = (e) => {
    if (e.buttons > 0 || e.pointerType === "touch") scrub(e);
  };

  function loop() {
    ctx.fillStyle = "#82ccdd";
    ctx.fillRect(0, 0, W, H);

    ctx.font = "96px serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(emoji, W / 2, H / 2);

    spawnCounter++;
    if (spawnCounter >= 45) {
      spawnCounter = 0;
      addSpot();
    }

    spots.forEach(s => {
      ctx.font = "30px serif";
      ctx.fillText("🟤", s.x, s.y);
    });

    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.y -= 1.2;
      b.life--;
      ctx.font = "20px serif";
      ctx.fillText("🫧", b.x, b.y);
      if (b.life <= 0) bubbles.splice(i, 1);
    }

    mgLoopId = requestAnimationFrame(loop);
  }
  mgLoopId = requestAnimationFrame(loop);
}