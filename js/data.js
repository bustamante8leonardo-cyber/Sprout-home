// ==========================================
// DATOS GLOBALES Y CONFIGURACIÓN (v1.2.0)
// ==========================================

const APP_VERSION = "v1.2.0";
const CHANGELOG = [
  "v1.2.0 (Balanceo de 4-5 semanas, descanso por tiempo real, cooldown en acariciar y minijuegos Guardia de Rocas y Baño)",
  "v1.1.0 (Minijuegos Lluvia de Bayas y Golpe al Tronco, subida de nivel y evolución automática)",
  "v1.0.0 (Iteración 1: núcleo de cuidado, barras de estado, base inicial, sistema de backup y perfil de test)"
];

// Tiempos de espera (en milisegundos)
const PET_COOLDOWN_MS = 10 * 60 * 1000;  // 10 minutos entre caricias
const BATH_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutos entre baños

// Datos de las 4 Bases y sus Buffs
const BASES = {
  1: {
    name: "Campamento Inicial",
    reqBoss: 0,
    cost: 0,
    buffText: "Sin bonificación",
    coinMult: 1.0,
    recovMult: 1.0,
    expMult: 1.0,
    statMult: 1.0
  },
  2: {
    name: "Cabaña Rústica",
    reqBoss: 2,
    cost: 150,
    buffText: "+15% Monedas en minijuegos",
    coinMult: 1.15,
    recovMult: 1.0,
    expMult: 1.0,
    statMult: 1.0
  },
  3: {
    name: "Finca del Lago",
    reqBoss: 3,
    cost: 400,
    buffText: "+20% Recuperación (HP y Energía)",
    coinMult: 1.15,
    recovMult: 1.20,
    expMult: 1.0,
    statMult: 1.0
  },
  4: {
    name: "Santuario Verde",
    reqBoss: 4,
    cost: 800,
    buffText: "+10% Stats en combate y +20% EXP",
    coinMult: 1.15,
    recovMult: 1.20,
    expMult: 1.20,
    statMult: 1.10
  }
};

// Árbol Evolutivo
const EVOLUTIONS = {
  sprout:    { name: "Sprout",    stage: "Bebé",        emoji: "🌱", color: "#5cb85c" },
  floracat:  { name: "Floracat",  stage: "Adolescente", emoji: "🌿", color: "#4ecdc4" },
  rootort:   { name: "Rootort",   stage: "Adolescente", emoji: "🐢", color: "#8d6e63" },
  nightbud:  { name: "Nightbud",  stage: "Adolescente", emoji: "🌙", color: "#6c5ce7" },
  feliflora: { name: "Feliflora", stage: "Adulto",      emoji: "🦁", color: "#00b894" },
  terratank: { name: "Terratank", stage: "Adulto",      emoji: "🌳", color: "#795548" },
  umbralux:  { name: "Umbralux",  stage: "Adulto",      emoji: "🦇", color: "#3f2b96" }
};

// Los 6 Jefes (Sombra Púrpura creciente)
const BOSSES = [
  { id: 1, name: "Pequeña Sombra",         zone: "Claro del Bosque",   hp: 60,  atk: 8,  def: 4,  spd: 6,  rewardCoins: 40,  rewardExp: 50  },
  { id: 2, name: "Sombra Creciente",       zone: "Cueva de Cristal",   hp: 110, atk: 14, def: 9,  spd: 11, rewardCoins: 90,  rewardExp: 110 },
  { id: 3, name: "Sombra Acechante",       zone: "Pantano de Niebla",  hp: 180, atk: 22, def: 15, spd: 18, rewardCoins: 160, rewardExp: 190 },
  { id: 4, name: "Sombra Titánica",        zone: "Ruinas Antiguas",    hp: 260, atk: 32, def: 24, spd: 26, rewardCoins: 260, rewardExp: 300 },
  { id: 5, name: "Sombra de la Fortaleza", zone: "Patio del Castillo", hp: 360, atk: 44, def: 34, spd: 36, rewardCoins: 400, rewardExp: 450 },
  { id: 6, name: "Coloso Ancestral",       zone: "Cráter Volcánico",   hp: 500, atk: 58, def: 46, spd: 48, rewardCoins: 700, rewardExp: 700 }
];

// Fórmula de EXP necesaria para el siguiente nivel
function calcExpNext(lvl) {
  return Math.round(45 + lvl * 28 + Math.pow(lvl, 1.5) * 5);
}

// Estado Inicial (Partida Nueva)
const NEW_GAME_STATE = {
  species: "sprout",
  level: 1,
  exp: 0,
  expNext: calcExpNext(1),
  hp: 50,
  maxHp: 50,
  energy: 100,
  hunger: 80,
  happiness: 80,
  atk: 5,
  def: 5,
  spd: 5,
  coins: 10,
  berries: 3,
  baseLevel: 1,
  bossesDefeated: 0,
  restEndTime: 0,
  restPct: 0,
  lastPetTime: 0,
  lastBathTime: 0,
  lastSaved: Date.now()
};

// Perfil de TEST con progreso intermedio
const TEST_GAME_STATE = {
  species: "floracat",
  level: 24,
  exp: 120,
  expNext: calcExpNext(24),
  hp: 115,
  maxHp: 130,
  energy: 85,
  hunger: 75,
  happiness: 90,
  atk: 26,
  def: 21,
  spd: 38,
  coins: 450,
  berries: 12,
  baseLevel: 2,
  bossesDefeated: 2,
  restEndTime: 0,
  restPct: 0,
  lastPetTime: 0,
  lastBathTime: 0,
  lastSaved: Date.now()
};