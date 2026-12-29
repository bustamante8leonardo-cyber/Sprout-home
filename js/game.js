// ==========================================
// LÓGICA PRINCIPAL Y GUARDADO (v1.2.0)
// ==========================================

const SAVE_KEY = "sprout_home_save_v1";
let state = {};

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      state = Object.assign({}, NEW_GAME_STATE, JSON.parse(raw));
      // Ajustar expNext si viene de una versión anterior
      if (state.expNext < calcExpNext(state.level)) {
        state.expNext = calcExpNext(state.level);
      }
    } else {
      state = JSON.parse(JSON.stringify(NEW_GAME_STATE));
    }
  } catch (e) {
    state = JSON.parse(JSON.stringify(NEW_GAME_STATE));
  }
  checkRestFinished();
}

function saveGame() {
  state.lastSaved = Date.now();
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function getBaseBuffs() {
  return BASES[state.baseLevel] || BASES[1];
}

function formatMs(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// --- SISTEMA DE DESCANSO POR TIEMPO REAL ---
function isResting() {
  return state.restEndTime > Date.now();
}

function startRest(minutes, pct) {
  if (isResting()) {
    return `Ya está descansando. Faltan ${formatMs(state.restEndTime - Date.now())}.`;
  }
  state.restEndTime = Date.now() + minutes * 60 * 1000;
  state.restPct = pct;
  saveGame();
  return `${EVOLUTIONS[state.species].name} se acostó a descansar (${minutes} min para recuperar ${pct}%).`;
}

function checkRestFinished() {
  if (state.restEndTime > 0 && Date.now() >= state.restEndTime) {
    const buff = getBaseBuffs();
    const pct = state.restPct || 5;
    const energyGain = Math.round(pct * buff.recovMult);
    const hpGain = Math.round((state.maxHp * (pct / 100)) * buff.recovMult);

    state.energy = clamp(state.energy + energyGain, 0, 100);
    state.hp = clamp(state.hp + hpGain, 0, state.maxHp);
    state.restEndTime = 0;
    state.restPct = 0;
    saveGame();
    return `¡${EVOLUTIONS[state.species].name} despertó renovado! (+${energyGain}% Energía, +${hpGain} HP).`;
  }
  return null;
}

// --- ACCIONES DE CUIDADO ---
function actionFeed() {
  if (isResting()) return `Está durmiendo. Faltan ${formatMs(state.restEndTime - Date.now())}.`;
  if (state.berries <= 0) return "No te quedan bayas. Compra una o juega Lluvia de Bayas.";

  const buff = getBaseBuffs();
  state.berries -= 1;
  state.hunger = clamp(state.hunger + Math.round(22 * buff.recovMult), 0, 100);
  state.hp = clamp(state.hp + Math.round(10 * buff.recovMult), 0, state.maxHp);
  state.happiness = clamp(state.happiness + 4, 0, 100);
  saveGame();
  return `${EVOLUTIONS[state.species].name} comió una baya dulce. ¡Se ve más sano!`;
}

function actionPet() {
  if (isResting()) return `Está durmiendo. Faltan ${formatMs(state.restEndTime - Date.now())}.`;

  const elapsed = Date.now() - (state.lastPetTime || 0);
  if (elapsed < PET_COOLDOWN_MS) {
    const left = formatMs(PET_COOLDOWN_MS - elapsed);
    return `${EVOLUTIONS[state.species].name} ya recibió mimos hace poco. Vuelve en ${left}.`;
  }

  state.lastPetTime = Date.now();
  state.happiness = clamp(state.happiness + 12, 0, 100);
  saveGame();
  return `¡A ${EVOLUTIONS[state.species].name} le encantaron las caricias! (+12% Felicidad)`;
}

function actionBuyBerry() {
  if (state.coins < 5) return "Necesitas 5 monedas para comprar una baya.";
  state.coins -= 5;
  state.berries += 1;
  saveGame();
  return "Compraste 1 baya por 5 monedas.";
}

function actionUpgradeBase() {
  const nextLvl = state.baseLevel + 1;
  const nextBase = BASES[nextLvl];
  if (!nextBase) return "Tu base ya está al nivel máximo.";
  if (state.bossesDefeated < nextBase.reqBoss) {
    return `Necesitas vencer al Jefe ${nextBase.reqBoss} primero.`;
  }
  if (state.coins < nextBase.cost) {
    return `Te faltan monedas (cuesta ${nextBase.cost} 🪙).`;
  }

  state.coins -= nextBase.cost;
  state.baseLevel = nextLvl;
  saveGame();
  return `¡Base mejorada a ${nextBase.name}! Nuevo buff: ${nextBase.buffText}.`;
}

// --- BACKUP, TEST Y REINICIO ---
function exportBackupString() {
  const json = JSON.stringify(state);
  return btoa(unescape(encodeURIComponent(json)));
}

function importBackupString(str) {
  try {
    const json = decodeURIComponent(escape(atob(str.trim())));
    const parsed = JSON.parse(json);
    if (typeof parsed.level !== "number" || !EVOLUTIONS[parsed.species]) {
      return { ok: false, msg: "El código de backup no es válido." };
    }
    state = Object.assign({}, NEW_GAME_STATE, parsed);
    saveGame();
    return { ok: true, msg: "Backup cargado correctamente." };
  } catch (e) {
    return { ok: false, msg: "Error al leer el backup. Revisa que esté completo." };
  }
}

function loadTestProfile() {
  state = JSON.parse(JSON.stringify(TEST_GAME_STATE));
  saveGame();
  return "Perfil TEST cargado (Floracat Lv.24, Base Nv.2, 2 jefes vencidos).";
}

function resetGame() {
  state = JSON.parse(JSON.stringify(NEW_GAME_STATE));
  saveGame();
  return "Partida reiniciada desde cero.";
}

// --- PROGRESIÓN Y RECOMPENSAS BALANCEADAS ---
function addExpAndCheckEvolution(expAmount) {
  let extraMsg = "";
  if (state.level >= 50) return extraMsg;

  state.exp += expAmount;

  while (state.exp >= state.expNext && state.level < 50) {
    state.exp -= state.expNext;
    state.level += 1;
    state.maxHp += 4;
    state.hp = clamp(state.hp + 4, 1, state.maxHp);
    state.expNext = calcExpNext(state.level);
    extraMsg += ` ¡Subió a Nv.${state.level}!`;

    if (state.level >= 20 && state.species === "sprout") {
      if (state.spd >= state.def && state.spd >= state.atk) {
        state.species = "floracat";
      } else if (state.def >= state.atk) {
        state.species = "rootort";
      } else {
        state.species = "nightbud";
      }
      extraMsg += ` ✨ ¡EVOLUCIONÓ a ${EVOLUTIONS[state.species].name}!`;
    }

    if (state.level >= 40 && ["floracat", "rootort", "nightbud"].includes(state.species)) {
      if (state.species === "floracat") state.species = "feliflora";
      else if (state.species === "rootort") state.species = "terratank";
      else if (state.species === "nightbud") state.species = "umbralux";
      extraMsg += ` ✨ ¡EVOLUCIÓN FINAL: ${EVOLUTIONS[state.species].name}!`;
    }
  }

  if (state.level >= 50) state.exp = 0;
  return extraMsg;
}

// Escala cada 5 niveles (tier 0 = Nv.1-4, tier 1 = Nv.5-9, etc.)
function applyMinigameReward(statType, score, extraCount) {
  const buff = getBaseBuffs();
  const tier = Math.floor(state.level / 5);

  // Caso especial: Baño y Cepillado
  if (statType === "bath") {
    state.lastBathTime = Date.now();
    const happyGain = Math.min(20, 8 + Math.floor(score / 2));
    const energyGain = Math.round((4 + Math.min(4, Math.floor(score / 4))) * buff.recovMult);
    const expGain = Math.round((2 + tier) * buff.expMult);
    state.happiness = clamp(state.happiness + happyGain, 0, 100);
    state.energy = clamp(state.energy + energyGain, 0, 100);
    const evoMsg = addExpAndCheckEvolution(expGain);
    saveGame();
    return `¡Baño listo! +${happyGain}% Felicidad, +${energyGain}% Energía, +${expGain} EXP.${evoMsg}`;
  }

  // Minijuegos de entrenamiento (SPD, ATK, DEF)
  // Nivel 1-4 (tier 0): 1-2 stat, 3-5 EXP, 1-2 monedas, 1-2 bayas
  const baseStat = score >= 16 ? 2 : 1;
  const statGain = baseStat + Math.floor(tier / 2);

  const baseExp = 3 + (score >= 12 ? 1 : 0) + (score >= 24 ? 1 : 0);
  const expGain = Math.round((baseExp + tier * 2) * buff.expMult);

  const baseCoins = score >= 15 ? 2 : 1;
  const coinsGain = Math.max(1, Math.round((baseCoins + tier) * buff.coinMult));

  let bonusBerries = 0;
  if (statType === "spd" && extraCount > 0) {
    bonusBerries = extraCount >= 10 ? 2 : 1;
    if (tier >= 3 && extraCount >= 16) bonusBerries += 1;
  }

  state[statType] += statGain;
  state.coins += coinsGain;
  state.berries += bonusBerries;
  state.happiness = clamp(state.happiness + 3, 0, 100);

  const evoMsg = addExpAndCheckEvolution(expGain);
  saveGame();

  const berryTxt = bonusBerries > 0 ? `, +${bonusBerries} 🍓` : "";
  return `Entrenamiento: +${statGain} ${statType.toUpperCase()}, +${expGain} EXP, +${coinsGain} 🪙${berryTxt}.${evoMsg}`;
}

// Bajar hambre con el paso del tiempo (cada 60 seg; 5 veces más lento si descansa)
setInterval(() => {
  if (isResting()) {
    if (Math.random() < 0.2) {
      state.hunger = clamp(state.hunger - 1, 0, 100);
    }
  } else {
    state.hunger = clamp(state.hunger - 1, 0, 100);
    if (state.hunger < 20) {
      state.happiness = clamp(state.happiness - 1, 0, 100);
    }
  }
  saveGame();
  if (typeof renderUI === "function") renderUI();
}, 60000);