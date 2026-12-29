// ==========================================
// INTERFAZ Y EVENTOS (v1.2.0)
// ==========================================

function setDialog(msg) {
  document.getElementById("ui-dialog").textContent = msg;
}

function renderUI() {
  const evo = EVOLUTIONS[state.species] || EVOLUTIONS.sprout;
  const base = BASES[state.baseLevel] || BASES[1];
  const resting = isResting();

  // Barra superior
  document.getElementById("ui-name-lvl").textContent = `${evo.name.toUpperCase()} Lv.${state.level}`;
  document.getElementById("ui-coins").textContent = `🪙 ${state.coins}`;
  document.getElementById("ui-berries").textContent = `🍓 ${state.berries}`;

  document.getElementById("ui-hp-text").textContent = `HP ${state.hp}/${state.maxHp}`;
  document.getElementById("ui-hp-bar").style.width = `${(state.hp / state.maxHp) * 100}%`;

  document.getElementById("ui-hunger-text").textContent = `Hambre ${state.hunger}%`;
  document.getElementById("ui-hunger-bar").style.width = `${state.hunger}%`;

  document.getElementById("ui-energy-text").textContent = `Energía ${state.energy}%`;
  document.getElementById("ui-energy-bar").style.width = `${state.energy}%`;

  // Escenario y Criatura
  const screen = document.getElementById("ui-screen");
  screen.className = `screen-area base-${state.baseLevel}`;
  document.getElementById("ui-base-badge").textContent = `Base Nv.${state.baseLevel}: ${base.name}`;
  document.getElementById("ui-pet-sprite").textContent = resting ? "💤" : evo.emoji;
  document.getElementById("ui-pet-label").textContent = resting
    ? `${evo.name} • Durmiendo`
    : `${evo.name} • ${evo.stage}`;

  // Cartel de descanso
  const restBanner = document.getElementById("ui-rest-banner");
  if (restBanner) {
    if (resting) {
      restBanner.classList.remove("hidden");
      restBanner.textContent = `💤 Descansando... ${formatMs(state.restEndTime - Date.now())}`;
    } else {
      restBanner.classList.add("hidden");
    }
  }

  // Actualizar etiqueta de precio de baya
  const buyBerryBtn = document.getElementById("btn-buy-berry");
  if (buyBerryBtn) buyBerryBtn.textContent = "🛒 Baya (5🪙)";

  // Pestaña Stats
  document.getElementById("stat-lvl").textContent = state.level;
  document.getElementById("stat-exp").textContent = `${state.exp} / ${state.expNext}`;
  document.getElementById("stat-happy").textContent = `${state.happiness}%`;
  document.getElementById("stat-atk").textContent = state.atk;
  document.getElementById("stat-def").textContent = state.def;
  document.getElementById("stat-spd").textContent = state.spd;
  document.getElementById("stat-bosses").textContent = state.bossesDefeated;

  // Pestaña Base
  document.getElementById("base-current-name").textContent = `Nv.${state.baseLevel} - ${base.name}`;
  document.getElementById("base-current-buff").textContent = base.buffText;

  const nextBase = BASES[state.baseLevel + 1];
  const upgradeCard = document.getElementById("base-upgrade-card");
  const upgradeBtn = document.getElementById("btn-upgrade-base");
  if (nextBase) {
    upgradeCard.style.display = "block";
    upgradeBtn.style.display = "block";
    document.getElementById("base-next-info").innerHTML =
      `<strong>Siguiente:</strong> ${nextBase.name}<br>` +
      `Requisito: Jefe ${nextBase.reqBoss} + ${nextBase.cost} 🪙<br>` +
      `Buff: ${nextBase.buffText}`;
    upgradeBtn.disabled = false;
  } else {
    document.getElementById("base-next-info").textContent = "¡Alcanzaste la Base definitiva!";
    upgradeBtn.style.display = "none";
  }

  // Versión y Changelog
  document.getElementById("ui-app-version").textContent = `Versión actual: ${APP_VERSION}`;
  const changelogEl = document.getElementById("ui-changelog");
  changelogEl.innerHTML = CHANGELOG.map(item => `<li>• ${item}</li>`).join("");
}

// Conectar eventos al cargar la página
document.addEventListener("DOMContentLoaded", () => {
  loadGame();
  renderUI();

  // Reloj cada segundo para el contador de descanso y despertar automático
  setInterval(() => {
    const wokeMsg = checkRestFinished();
    if (wokeMsg) {
      setDialog(wokeMsg);
      renderUI();
    } else if (isResting()) {
      const restBanner = document.getElementById("ui-rest-banner");
      if (restBanner) {
        restBanner.textContent = `💤 Descansando... ${formatMs(state.restEndTime - Date.now())}`;
      }
    }
  }, 1000);

  // Cambio de pestañas
  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
      document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
      btn.classList.add("active");
      const target = document.getElementById(`tab-${btn.dataset.tab}`);
      if (target) target.classList.add("active");
    });
  });

  // Acciones de cuidado
  document.getElementById("btn-feed")?.addEventListener("click", () => {
    setDialog(actionFeed());
    renderUI();
  });
  document.getElementById("btn-pet")?.addEventListener("click", () => {
    setDialog(actionPet());
    renderUI();
  });
  document.getElementById("ui-pet-sprite")?.addEventListener("click", () => {
    setDialog(actionPet());
    renderUI();
  });
  document.getElementById("btn-buy-berry")?.addEventListener("click", () => {
    setDialog(actionBuyBerry());
    renderUI();
  });

  // Modal de Descanso (3, 10 y 30 minutos)
  const restModal = document.getElementById("rest-modal");
  document.getElementById("btn-rest")?.addEventListener("click", () => {
    if (isResting()) {
      setDialog(`Ya está descansando. Faltan ${formatMs(state.restEndTime - Date.now())}.`);
      return;
    }
    restModal.classList.remove("hidden");
  });
  document.getElementById("btn-rest-3")?.addEventListener("click", () => {
    restModal.classList.add("hidden");
    setDialog(startRest(3, 5));
    renderUI();
  });
  document.getElementById("btn-rest-10")?.addEventListener("click", () => {
    restModal.classList.add("hidden");
    setDialog(startRest(10, 25));
    renderUI();
  });
  document.getElementById("btn-rest-30")?.addEventListener("click", () => {
    restModal.classList.add("hidden");
    setDialog(startRest(30, 100));
    renderUI();
  });
  document.getElementById("btn-rest-cancel")?.addEventListener("click", () => {
    restModal.classList.add("hidden");
  });

  // Mejora de base
  document.getElementById("btn-upgrade-base")?.addEventListener("click", () => {
    setDialog(actionUpgradeBase());
    renderUI();
  });

  // Los 4 Minijuegos
  document.getElementById("btn-mg-berries")?.addEventListener("click", () => startMinigame("berries"));
  document.getElementById("btn-mg-log")?.addEventListener("click", () => startMinigame("log"));
  document.getElementById("btn-mg-rocks")?.addEventListener("click", () => startMinigame("rocks"));
  document.getElementById("btn-mg-bath")?.addEventListener("click", () => startMinigame("bath"));
  document.getElementById("btn-mg-close")?.addEventListener("click", () => finishMinigame(false));

  // Configuración: Backup, Test y Reinicio
  const backupBox = document.getElementById("backup-textarea");

  document.getElementById("btn-export")?.addEventListener("click", () => {
    const code = exportBackupString();
    backupBox.value = code;
    backupBox.select();
    navigator.clipboard?.writeText(code).catch(() => {});
    setDialog("Backup generado en el cuadro de texto. ¡Copialo para guardarlo!");
  });

  document.getElementById("btn-import")?.addEventListener("click", () => {
    if (!backupBox.value.trim()) {
      setDialog("Pega un código de backup en el cuadro primero.");
      return;
    }
    const res = importBackupString(backupBox.value);
    setDialog(res.msg);
    renderUI();
  });

  document.getElementById("btn-load-test")?.addEventListener("click", () => {
    setDialog(loadTestProfile());
    renderUI();
  });

  document.getElementById("btn-reset")?.addEventListener("click", () => {
    if (confirm("¿Seguro que querés reiniciar toda la partida?")) {
      setDialog(resetGame());
      renderUI();
    }
  });
});