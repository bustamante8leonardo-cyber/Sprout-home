// ==========================================
// MINIJUEGOS DE 30 SEGUNDOS (v1.1.0)
// ==========================================

const MG_DURATION = 30;
let mgActive = null;
let mgLoopId = null;
let mgTimerId = null;
let mgTimeLeft = MG_DURATION;
let mgScore = 0;
let mgExtra = 0; // Bayas atrapadas en Lluvia de Bayas

// Iniciar un minijuego ("berries" o "log")
function startMinigame(type) {
  if (state.energy < 15) {
    setDialog("No tienes suficiente Energía (necesitas al menos 15%). ¡Descansa un poco!");
    return;
  }

  // Consumir energía y un poco de hambre al empezar
  state.energy = clamp(state.energy - 15, 0, 100);
  state.hunger = clamp(state.hunger - 8, 0, 100);
  saveGame();
  renderUI();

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
  }

  updateMgHUD();
  clearInterval(mgTimerId);
  mgTimerId = setInterval(() => {
    mgTimeLeft -= 1;
    updateMgHUD();
    if (mgTimeLeft <= 0) {
      finishMinigame(true);
    }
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
    const statType = mgActive === "berries" ? "spd" : "atk";
    const bonusBerries = mgActive === "berries" ? Math.min(6, Math.floor(mgExtra / 2)) : 0;
    const msg = applyMinigameReward(statType, mgScore, bonusBerries);
    setDialog(msg);
  } else {
    setDialog("Saliste del entrenamiento antes de terminar.");
  }

  mgActive = null;
  renderUI();
}

// ------------------------------------------
// MINIJUEGO 1: LLUVIA DE BAYAS (Velocidad)
// ------------------------------------------
function runBerriesGame() {
  const canvas = document.getElementById("mg-canvas");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  const emoji = (EVOLUTIONS[state.species] || EVOLUTIONS.sprout).emoji;

  let playerX = W / 2;
  let items = [];
  let spawnCounter = 0;
  let flashRed = 0;

  function movePlayer(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = W / rect.width;
    const x = (e.clientX - rect.left) * scaleX;
    playerX = clamp(x, 24, W - 24);
  }

  canvas.onpointerdown = movePlayer;
  canvas.onpointermove = (e) => {
    if (e.buttons > 0 || e.pointerType === "touch") movePlayer(e);
  };

  function loop() {
    // Fondo cielo/bosque
    ctx.fillStyle = "#b8e994";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#78e08f";
    ctx.fillRect(0, H - 46, W, 46);

    if (flashRed > 0) {
      ctx.fillStyle = "rgba(217, 83, 79, 0.35)";
      ctx.fillRect(0, 0, W, H);
      flashRed--;
    }

    // Generar bayas o avispas
    spawnCounter++;
    if (spawnCounter >= 26) {
      spawnCounter = 0;
      const isWasp = Math.random() < 0.28;
      items.push({
        x: 20 + Math.random() * (W - 40),
        y: -15,
        speed: 2.3 + Math.random() * 1.8,
        type: isWasp ? "wasp" : "berry"
      });
    }

    // Dibujar jugador
    ctx.font = "34px serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(emoji, playerX, H - 30);

    // Actualizar ítems
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.y += it.speed;
      ctx.font = "24px serif";
      ctx.fillText(it.type === "berry" ? "🍓" : "🐝", it.x, it.y);

      // Colisión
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
// MINIJUEGO 2: GOLPE AL TRONCO (Ataque)
// ------------------------------------------
function runLogGame() {
  const canvas = document.getElementById("mg-canvas");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  const emoji = (EVOLUTIONS[state.species] || EVOLUTIONS.sprout).emoji;

  let cursor = 0.5;
  let dir = 1;
  let speed = 0.018;
  let zoneCenter = 0.5;
  let zoneWidth = 0.24;
  let shake = 0;
  let feedbackText = "";
  let feedbackColor = "#222";
  let feedbackTimer = 0;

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
    // Fondo claro de entrenamiento
    ctx.fillStyle = "#f6e58d";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#badc58";
    ctx.fillRect(0, H - 105, W, 105);

    // Mover cursor
    cursor += speed * dir;
    if (cursor >= 1) { cursor = 1; dir = -1; }
    if (cursor <= 0) { cursor = 0; dir = 1; }

    // Dibujar criatura y tronco
    const shakeX = shake > 0 ? (Math.random() - 0.5) * 10 : 0;
    if (shake > 0) shake--;

    ctx.font = "46px serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(emoji, W * 0.32 + (shake > 0 ? 12 : 0), H * 0.45);
    ctx.font = "54px serif";
    ctx.fillText("🪵", W * 0.68 + shakeX, H * 0.45);

    // Feedback flotante
    if (feedbackTimer > 0) {
      ctx.font = "bold 20px monospace";
      ctx.fillStyle = feedbackColor;
      ctx.fillText(feedbackText, W / 2, H * 0.2);
      feedbackTimer--;
    }

    // Barra de timing
    const barX = 24;
    const barY = H - 56;
    const barW = W - 48;
    const barH = 26;

    ctx.fillStyle = "#2c3e50";
    ctx.fillRect(barX, barY, barW, barH);

    // Zona verde
    const greenX = barX + (zoneCenter - zoneWidth / 2) * barW;
    ctx.fillStyle = "#2ecc71";
    ctx.fillRect(greenX, barY, zoneWidth * barW, barH);

    // Centro dorado (crítico)
    const goldX = barX + (zoneCenter - 0.045) * barW;
    ctx.fillStyle = "#f1c40f";
    ctx.fillRect(goldX, barY, 0.09 * barW, barH);

    // Cursor móvil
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