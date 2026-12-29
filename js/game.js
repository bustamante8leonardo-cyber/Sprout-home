// ==========================================
// LÓGICA PRINCIPAL Y GUARDADO (v1.0.0)
// ==========================================

const SAVE_KEY = "sprout_home_save_v1";
let state = {};

// Cargar partida o crear una nueva
function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      state = Object.assign({}, NEW_GAME_STATE, JSON.parse(raw));
    } else {
      state = JSON.parse(JSON.stringify(NEW_GAME_STATE));
    }
  } catch (e) {
    state = JSON.parse(JSON.stringify(NEW_GAME_STATE));
  }
}

// Guardar automáticamente en el dispositivo
function saveGame() {
  state.lastSaved = Date.now();
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

// Utilidad para mantener valores dentro de un rango
function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

// Obtener multiplicadores de la Base actual
function getBaseBuffs() {
  return BASES[state.baseLevel] || BASES[1];
}

// Acción: Alimentar con una baya
function actionFeed() {
  if (state.berries <= 0) {
    return "No te quedan bayas. Compra una o juega minijuegos.";
  }
  const buff = getBaseBuffs();
  state.berries -= 1;
  state.hunger = clamp(state.hunger + Math.round(25 * buff.recovMult), 0, 100);
  state.hp = clamp(state.hp + Math.round(15 * buff.recovMult), 0, state.maxHp);
  state.happiness = clamp(state.happiness + 5, 0, 100);
  saveGame();
  return `${EVOLUTIONS[state.species].name} comió una baya dulce. ¡Se ve más sano!`;
}

// Acción: Acariciar
function actionPet() {
  state.happiness = clamp(state.happiness + 10, 0, 100);
  saveGame();
  return `¡A ${EVOLUTIONS[state.species].name} le encantan las caricias!`;
}

// Acción: Descansar (recupera energía y un poco de HP)
function actionRest() {
  const buff = getBaseBuffs();
  const energyGain = Math.round(30 * buff.recovMult);
  const hpGain = Math.round(10 * buff.recovMult);
  state.energy = clamp(state.energy + energyGain, 0, 100);
  state.hp = clamp(state.hp + hpGain, 0, state.maxHp);
  state.hunger = clamp(state.hunger - 5, 0, 100);
  saveGame();
  return `${EVOLUTIONS[state.species].name} descansó en la base (+${energyGain} Energía, +${hpGain} HP).`;
}

// Acción: Comprar baya
function actionBuyBerry() {
  if (state.coins < 10) {
    return "Necesitas 10 monedas para comprar una baya.";
  }
  state.coins -= 10;
  state.berries += 1;
  saveGame();
  return "Compraste 1 baya por 10 monedas.";
}

// Acción: Mejorar la Base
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

// Exportar Backup en formato texto (Base64)
function exportBackupString() {
  const json = JSON.stringify(state);
  return btoa(unescape(encodeURIComponent(json)));
}

// Importar Backup desde texto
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

// Cargar el Perfil de Test con progreso intermedio
function loadTestProfile() {
  state = JSON.parse(JSON.stringify(TEST_GAME_STATE));
  saveGame();
  return "Perfil TEST cargado (Floracat Lv.24, Base Nv.2, 2 jefes vencidos).";
}

// Reiniciar partida desde cero
function resetGame() {
  state = JSON.parse(JSON.stringify(NEW_GAME_STATE));
  saveGame();
  return "Partida reiniciada desde cero.";
}

// Sumar EXP, subir de nivel y revisar evolución (Nv.20 y Nv.40)
function addExpAndCheckEvolution(expAmount) {
  let extraMsg = "";
  if (state.level >= 50) return extraMsg;

  state.exp += expAmount;

  while (state.exp >= state.expNext && state.level < 50) {
    state.exp -= state.expNext;
    state.level += 1;
    state.maxHp += 4;
    state.hp = clamp(state.hp + 4, 1, state.maxHp);
    state.expNext = Math.round(50 + state.level * 15);
    extraMsg += ` ¡Subió a Nv.${state.level}!`;

    // Evolución Etapa 2 (Nivel 20) según el stat más alto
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

    // Evolución Etapa 3 (Nivel 40)
    if (state.level >= 40) {
      if (state.species === "floracat") state.species = "feliflora";
      else if (state.species === "rootort") state.species = "terratank";
      else if (state.species === "nightbud") state.species = "umbralux";
      if (["feliflora", "terratank", "umbralux"].includes(state.species)) {
        extraMsg += ` ✨ ¡EVOLUCIÓN FINAL: ${EVOLUTIONS[state.species].name}!`;
      }
    }
  }

  if (state.level >= 50) {
    state.exp = 0;
  }
  return extraMsg;
}

// Aplicar recompensas al terminar un minijuego
function applyMinigameReward(statType, score, bonusBerries) {
  const buff = getBaseBuffs();
  const statGain = Math.max(1, Math.floor(score / 4));
  const coinsGain = Math.round((8 + score * 1.5) * buff.coinMult);
  const expGain = Math.round((12 + score * 2) * buff.expMult);

  state[statType] += statGain;
  state.coins += coinsGain;
  state.berries += bonusBerries;
  state.happiness = clamp(state.happiness + 6, 0, 100);

  const evoMsg = addExpAndCheckEvolution(expGain);
  saveGame();

  const berryTxt = bonusBerries > 0 ? `, +${bonusBerries} 🍓` : "";
  return `Entrenamiento listo: +${statGain} ${statType.toUpperCase()}, +${expGain} EXP, +${coinsGain} 🪙${berryTxt}.${evoMsg}`;
}

// Bajar ligeramente hambre y energía con el paso del tiempo (cada 60 seg)
setInterval(() => {
  state.hunger = clamp(state.hunger - 1, 0, 100);
  if (state.hunger < 20) {
    state.happiness = clamp(state.happiness - 1, 0, 100);
  }
  saveGame();
  if (typeof renderUI === "function") renderUI();
}, 60000);