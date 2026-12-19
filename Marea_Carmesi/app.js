(() => {
  const STORAGE_KEY = 'marea-carmesi-app-v1';
  const W = 360;
  const H = 560;
  const chapterBriefings = [
    'La corriente menstrual abre su camino. Acompaña a Luma y despeja el primer cauce.',
    'El endometrio y el flujo siguen su recorrido. Los nudos de sombra se hacen más densos.',
    'La marea profunda se arremolina. Luma necesita una última travesía por el cauce.'
  ];
  const wavePlan = [
    { name: 'Primer flujo', chapter: 'La corriente despierta', count: 6, hpEvery: 0, speed: 23 },
    { name: 'Pequeñas corrientes', chapter: 'La corriente despierta', count: 7, hpEvery: 0, speed: 25 },
    { name: 'Nudos carmesí', chapter: 'La corriente despierta', count: 8, hpEvery: 4, speed: 27, boss: true, bossName: 'Nudo raíz' },
    { name: 'Río de tejido', chapter: 'El cauce se ramifica', count: 7, hpEvery: 3, speed: 28 },
    { name: 'Oleaje suave', chapter: 'El cauce se ramifica', count: 8, hpEvery: 3, speed: 30 },
    { name: 'Camino a través', chapter: 'El cauce se ramifica', count: 9, hpEvery: 3, speed: 32, boss: true, bossName: 'La tejedora' },
    { name: 'Las sombras despiertan', chapter: 'La marea profunda', count: 8, hpEvery: 2, speed: 33 },
    { name: 'Marea profunda', chapter: 'La marea profunda', count: 9, hpEvery: 2, speed: 35 },
    { name: 'Cauce abierto', chapter: 'La marea profunda', count: 10, hpEvery: 2, speed: 37, boss: true, bossName: 'Corazón de marea' }
  ];
  const defaultState = {
    wavesCleared: 0,
    bestKills: 0,
    progressWave: 0,
    archive: ['flow'],
    options: { sound: true, vibration: false, reducedMotion: false, largeText: false }
  };
  const upgradeCatalog = [
    { id: 'split', name: 'Cono carmesí', icon: '⋔', max: 2, description: 'Añade dos ondas a cada ráfaga, en abanico.' },
    { id: 'piercing', name: 'Pulso perforante', icon: '↟', max: 2, description: 'Las ondas atraviesan más nudos antes de apagarse.' },
    { id: 'rapid', name: 'Cadencia viva', icon: '»', max: 3, description: 'Aumenta la velocidad de disparo continuo.' },
    { id: 'orbit', name: 'Satélites de luz', icon: '◌', max: 2, description: 'Orbes giratorios dañan a las criaturas cercanas.' },
    { id: 'vitality', name: 'Membrana firme', icon: '♡', max: 2, description: 'Gana un corazón máximo y recupera uno.' },
    { id: 'dash', name: 'Impulso fugaz', icon: '✧', max: 3, description: 'Recarga antes el impulso y avanza más al esquivar.' }
  ];
  const archiveEntries = [
    { id: 'flow', icon: '≈', title: 'La marea menstrual', text: 'La corriente del juego representa el flujo menstrual: sangre y tejido del revestimiento del útero, dibujados aquí con formas fantásticas.' },
    { id: 'lining', icon: '❀', title: 'El endometrio', text: 'Los pétalos de luz representan fragmentos del tejido que recubre el interior del útero y que se desprende durante la menstruación.' },
    { id: 'waves', icon: '∿', title: 'Los pulsos de Luma', text: 'Las ondas que dispara Luma son pulsos de fantasía. Cada mutación altera su forma y abre otras maneras de combatir.' },
    { id: 'shadows', icon: '✦', title: 'Guardianes carmesí', text: 'Los guardianes son criaturas inventadas a partir de formas del flujo. Sus patrones son retos de juego y no indican un problema de salud.' }
  ];
  const views = {
    home: document.querySelector('#home-view'),
    arena: document.querySelector('#arena-view'),
    archive: document.querySelector('#archive-view'),
    options: document.querySelector('#options-view')
  };
  const canvas = document.querySelector('#game-canvas');
  const ctx = canvas.getContext('2d');
  const game = {
    active: false,
    paused: false,
    inProgress: false,
    raf: 0,
    lastTime: 0,
    waveIndex: 0,
    kills: 0,
    spawned: 0,
    spawnTimer: 0,
    playerX: W / 2,
    moveTargetX: W / 2,
    lastMoveDir: 1,
    moveSpeed: 0,
    pointerLastX: W / 2,
    pointerLastTime: 0,
    health: 3,
    maxHealth: 3,
    invulnerable: 0,
    dashCooldown: 0,
    dashTimer: 0,
    dashCount: 0,
    orbitAngle: 0,
    enemyNextId: 0,
    build: { split: 0, piercing: 0, rapid: 0, orbit: 0, vitality: 0, dash: 0 },
    enemies: [],
    shots: [],
    enemyShots: [],
    warnings: [],
    particles: [],
    rings: [],
    popTexts: [],
    ambient: [],
    pointerDown: false,
    fireCooldown: 0,
    combo: 0,
    comboTimer: 0,
    shake: 0,
    muzzleFlash: 0,
    clock: 0
  };

  let state = loadState();
  let audioContext = null;
  let toastTimer = 0;
  let deferredInstallPrompt = null;
  const heldFire = new Set();

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return {
        wavesCleared: Number.isInteger(saved.wavesCleared) ? Math.max(0, saved.wavesCleared) : defaultState.wavesCleared,
        bestKills: Number.isInteger(saved.bestKills) ? Math.max(0, saved.bestKills) : defaultState.bestKills,
        progressWave: Number.isInteger(saved.progressWave) ? Math.max(0, Math.min(saved.progressWave, wavePlan.length)) : defaultState.progressWave,
        archive: Array.isArray(saved.archive) ? saved.archive : ['flow'],
        options: { ...defaultState.options, ...(saved.options || {}) }
      };
    } catch (_) {
      return JSON.parse(JSON.stringify(defaultState));
    }
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) { /* The game stays playable without persistent storage. */ }
  }

  function notify(message) {
    const toast = document.querySelector('#toast');
    toast.textContent = message;
    toast.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('show'), 2200);
  }

  function applyOptions() {
    document.body.classList.toggle('reduced-motion', state.options.reducedMotion);
    document.body.classList.toggle('large-text', state.options.largeText);
  }

  function setView(name) {
    if (name !== 'arena' && game.active && !game.paused) pauseGame(true);
    document.body.classList.toggle('in-arena', name === 'arena');
    Object.entries(views).forEach(([key, element]) => element.classList.toggle('hidden', key !== name));
    document.querySelectorAll('.nav-item').forEach((button) => {
      const active = button.dataset.view === name;
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    if (name === 'home') renderHome();
    if (name === 'archive') renderArchive();
    if (name === 'options') syncOptions();
    if (name === 'arena') {
      resizeCanvas();
      if (game.inProgress && game.paused) showPauseOverlay(true);
    }
    window.scrollTo({ top: 0, behavior: state.options.reducedMotion ? 'auto' : 'smooth' });
  }

  function waveGoal() { return wavePlan[game.waveIndex].count; }

  function updateHud() {
    const plan = wavePlan[game.waveIndex];
    document.querySelector('#current-wave').textContent = game.waveIndex + 1;
    document.querySelector('#wave-total-label').textContent = wavePlan.length;
    document.querySelector('#kill-count').textContent = game.kills;
    document.querySelector('#kill-goal').textContent = waveGoal();
    document.querySelector('#game-status').textContent = plan.boss
      ? `${plan.chapter}: ${plan.name}. Sobrevive y vence a la criatura guardiana.`
      : `${plan.chapter}: ${plan.name}. Sobrevive a la oleada y dispersa los nudos.`;
    document.querySelector('#wave-progress-bar').style.width = `${Math.round(game.kills / waveGoal() * 100)}%`;
    document.querySelector('.wave-progress').setAttribute('aria-valuenow', Math.round(game.kills / waveGoal() * 100));
    document.querySelector('#health-count').textContent = '♥'.repeat(game.health) + '♡'.repeat(Math.max(0, game.maxHealth - game.health));
    document.querySelector('#health-badge').setAttribute('aria-label', `Vida de Luma: ${game.health} de ${game.maxHealth}`);
    document.body.classList.toggle('low-health', game.health <= 1);
    document.querySelector('#boss-health-shell').classList.add('hidden');
    document.querySelector('#combo-badge').classList.add('hidden');
  }

  function updateBossHud(enemy) {
    const progress = Math.max(0, Math.round(enemy.hp / enemy.maxHp * 100));
    document.querySelector('#boss-health-bar').style.width = `${progress}%`;
    document.querySelector('#boss-health-shell').setAttribute('aria-valuenow', progress);
    document.querySelector('#boss-health-shell').classList.toggle('boss-critical', progress <= 50);
  }

  function renderHome() {
    document.querySelector('#wave-total').textContent = state.wavesCleared;
    document.querySelector('#best-total').textContent = state.bestKills;
    document.querySelector('#archive-count').textContent = `${state.archive.length} de ${archiveEntries.length} hallazgos`;
    document.querySelector('#archive-progress').style.width = `${(state.archive.length / archiveEntries.length) * 100}%`;
    const progress = Math.min(state.progressWave, wavePlan.length);
    document.querySelector('#campaign-progress').textContent = `${progress} / ${wavePlan.length}`;
    const startLabel = progress >= wavePlan.length ? 'Rejugar la campaña' : progress > 0 ? `Continuar, oleada ${progress + 1}` : 'Entrar en la marea';
    document.querySelector('#start-game-label').textContent = startLabel;
  }

  function renderArchive() {
    const grid = document.querySelector('#archive-grid');
    grid.innerHTML = '';
    archiveEntries.forEach((entry) => {
      const unlocked = state.archive.includes(entry.id);
      const card = document.createElement('article');
      card.className = `archive-card${unlocked ? '' : ' locked'}`;
      card.innerHTML = `<span class="archive-symbol" aria-hidden="true">${unlocked ? entry.icon : '· · ·'}</span><h2>${unlocked ? entry.title : 'Hallazgo por descubrir'}</h2><p>${unlocked ? entry.text : 'Avanza por las oleadas para revelar este apunte del archivo.'}</p>`;
      grid.append(card);
    });
  }

  function syncOptions() {
    document.querySelector('#sound-toggle').checked = state.options.sound;
    document.querySelector('#vibration-toggle').checked = state.options.vibration;
    document.querySelector('#motion-toggle').checked = state.options.reducedMotion;
    document.querySelector('#text-toggle').checked = state.options.largeText;
  }

  function setOption(key, value) {
    state.options[key] = value;
    saveState();
    applyOptions();
  }

  async function triggerInstall() {
    if (!deferredInstallPrompt) {
      notify('Abre el menú del navegador y elige «Instalar app» o «Añadir a pantalla de inicio». La instalación requiere HTTPS o localhost.');
      return;
    }
    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null;
    document.querySelector('#install-app').classList.add('hidden');
    try {
      await promptEvent.prompt();
      const result = await promptEvent.userChoice;
      notify(result.outcome === 'accepted' ? 'Marea Carmesí ya está en tu dispositivo.' : 'Puedes instalarla cuando te apetezca.');
    } catch (_) {
      notify('Abre el menú del navegador para instalar Marea Carmesí.');
    }
  }

  function updateConnectionStatus() {
    document.querySelector('#offline-pill').classList.toggle('hidden', navigator.onLine !== false);
  }

  function setupAppShell() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // Core play stays available in the current tab if offline caching is unavailable.
      });
    }
    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      deferredInstallPrompt = event;
      document.querySelector('#install-app').classList.remove('hidden');
    });
    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      document.querySelector('#install-app').classList.add('hidden');
      notify('Marea Carmesí quedó instalada.');
    });
    const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    if (standalone) document.querySelector('#install-app').classList.add('hidden');
    window.addEventListener('online', () => { updateConnectionStatus(); notify('Conexión restablecida.'); });
    window.addEventListener('offline', updateConnectionStatus);
    updateConnectionStatus();
  }

  function playTone(freq, duration) {
    if (!state.options.sound) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      audioContext ||= new AudioCtx();
      if (audioContext.state === 'suspended') audioContext.resume();
      const osc = audioContext.createOscillator();
      const gain = audioContext.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(.0001, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(.025, audioContext.currentTime + .015);
      gain.gain.exponentialRampToValueAtTime(.0001, audioContext.currentTime + duration);
      osc.connect(gain); gain.connect(audioContext.destination);
      osc.start(); osc.stop(audioContext.currentTime + duration + .02);
    } catch (_) { /* Audio is optional. */ }
  }

  function initAmbient() {
    game.ambient = Array.from({ length: 24 }, (_, index) => ({
      x: (index * 83 + 31) % W,
      y: (index * 137 + 51) % H,
      radius: 1 + ((index * 7) % 3) * .45,
      speed: 8 + (index % 5) * 4,
      phase: index * 1.7
    }));
  }

  function resizeCanvas() {
    if (!canvas || !ctx) return;
    const width = canvas.clientWidth || 360;
    const height = width * H / W;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    drawGame();
  }

  function roundRect(context, x, y, width, height, radius) {
    context.beginPath();
    context.roundRect(x, y, width, height, radius);
  }

  function drawBackground() {
    const background = ctx.createLinearGradient(0, 0, 0, H);
    background.addColorStop(0, '#3e1e39');
    background.addColorStop(.43, '#522440');
    background.addColorStop(1, '#35182f');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, W, H);

    // Stylized uterine chamber narrowing into the menstrual canal.
    ctx.beginPath();
    ctx.moveTo(26, -20);
    ctx.bezierCurveTo(2, 75, 33, 177, 78, 237);
    ctx.bezierCurveTo(106, 279, 120, 310, 138, 362);
    ctx.lineTo(152, H + 12);
    ctx.lineTo(208, H + 12);
    ctx.lineTo(222, 362);
    ctx.bezierCurveTo(240, 310, 254, 279, 282, 237);
    ctx.bezierCurveTo(327, 177, 358, 75, 334, -20);
    ctx.closePath();
    const lining = ctx.createLinearGradient(0, 0, 0, H);
    lining.addColorStop(0, '#9e4964');
    lining.addColorStop(.48, '#b65770');
    lining.addColorStop(1, '#72314f');
    ctx.fillStyle = lining;
    ctx.fill();
    ctx.strokeStyle = 'rgba(249,184,174,.24)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Fine endometrial folds add depth to the walls without making the scene gory.
    ctx.lineWidth = 1.2;
    for (let side = 0; side < 2; side += 1) {
      for (let fold = 0; fold < 6; fold += 1) {
        const offset = fold * 15;
        ctx.strokeStyle = `rgba(255,207,197,${.08 + (fold % 3) * .025})`;
        ctx.beginPath();
        if (side === 0) {
          ctx.moveTo(25 + offset, 38 + fold * 11);
          ctx.bezierCurveTo(51 + offset, 115, 69 + offset, 182, 112 + offset * .25, 244);
        } else {
          ctx.moveTo(W - 25 - offset, 38 + fold * 11);
          ctx.bezierCurveTo(W - 51 - offset, 115, W - 69 - offset, 182, W - 112 - offset * .25, 244);
        }
        ctx.stroke();
      }
    }

    ctx.beginPath();
    ctx.moveTo(68, -15);
    ctx.bezierCurveTo(43, 89, 74, 179, 117, 235);
    ctx.bezierCurveTo(143, 273, 153, 304, 162, 352);
    ctx.lineTo(166, H);
    ctx.lineTo(194, H);
    ctx.lineTo(198, 352);
    ctx.bezierCurveTo(207, 304, 217, 273, 243, 235);
    ctx.bezierCurveTo(286, 179, 317, 89, 292, -15);
    ctx.closePath();
    const channel = ctx.createLinearGradient(0, 0, 0, H);
    channel.addColorStop(0, '#e38a92');
    channel.addColorStop(.55, '#bc526e');
    channel.addColorStop(1, '#8c3557');
    ctx.fillStyle = channel;
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(108, 0); ctx.bezierCurveTo(135, 92, 130, 174, 163, 268);
    ctx.bezierCurveTo(177, 314, 177, 416, 175, H);
    ctx.lineTo(185, H); ctx.bezierCurveTo(183, 416, 183, 314, 197, 268);
    ctx.bezierCurveTo(230, 174, 225, 92, 252, 0); ctx.closePath();
    ctx.clip();
    const stream = ctx.createLinearGradient(0, 0, 0, H);
    stream.addColorStop(0, '#f6aaa0'); stream.addColorStop(.48, '#d96d7c'); stream.addColorStop(1, '#ad3d60');
    ctx.fillStyle = stream; ctx.fillRect(100, 0, 160, H);
    ctx.restore();

    // Slow luminous bands travel through the menstrual stream.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(108, 0); ctx.bezierCurveTo(135, 92, 130, 174, 163, 268);
    ctx.bezierCurveTo(177, 314, 177, 416, 175, H);
    ctx.lineTo(185, H); ctx.bezierCurveTo(183, 416, 183, 314, 197, 268);
    ctx.bezierCurveTo(230, 174, 225, 92, 252, 0); ctx.closePath();
    ctx.clip();
    const visualClock = state.options.reducedMotion ? 0 : game.clock;
    for (let band = 0; band < 6; band += 1) {
      const startY = (visualClock * (22 + band * 2) + band * 99) % (H + 90) - 45;
      ctx.beginPath();
      for (let point = 0; point <= 9; point += 1) {
        const y = startY + point * 11;
        const x = W / 2 + Math.sin(y * .025 + visualClock * .65 + band) * (8 + band * 1.4);
        if (point === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(255,231,211,${.12 + (band % 3) * .035})`;
      ctx.lineWidth = band % 2 === 0 ? 2.2 : 1.1;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(255,219,199,.3)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(148, 16); ctx.bezierCurveTo(157, 102, 145, 174, 170, 258); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(213, 31); ctx.bezierCurveTo(202, 130, 214, 188, 188, 265); ctx.stroke();

    if (!state.options.reducedMotion) {
      game.ambient.forEach((particle) => {
        const alpha = .18 + .2 * Math.sin(game.clock * .8 + particle.phase);
        const y = (particle.y + game.clock * particle.speed) % H;
        ctx.fillStyle = `rgba(255,226,211,${alpha})`;
        ctx.beginPath(); ctx.ellipse(particle.x, y, particle.radius * .75, particle.radius * 1.5, .15, 0, Math.PI * 2); ctx.fill();
      });
    }
    const vignette = ctx.createRadialGradient(W / 2, H * .48, 90, W / 2, H * .48, 390);
    vignette.addColorStop(0, 'rgba(39,10,34,0)');
    vignette.addColorStop(1, 'rgba(23,7,24,.38)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function drawEnemy(enemy) {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(enemy.angle);
    const radius = enemy.radius;
    ctx.shadowColor = enemy.phaseTwo ? 'rgba(255,194,126,.78)' : enemy.isBoss ? 'rgba(253,104,143,.62)' : 'rgba(253,104,143,.42)';
    ctx.shadowBlur = 12 + Math.sin(enemy.phase * 4) * 3 + (enemy.phaseTwo ? 8 : 0);
    const points = enemy.isBoss ? 16 : enemy.hp > 1 ? 12 : 10;
    ctx.beginPath();
    for (let point = 0; point < points; point += 1) {
      const angle = Math.PI * 2 * point / points;
      const wobble = point % 2 === 0 ? 1 : enemy.isBoss ? .82 : .7;
      const x = Math.cos(angle) * radius * wobble;
      const y = Math.sin(angle) * radius * wobble * .85;
      if (point === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    const blob = ctx.createRadialGradient(-radius * .3, -radius * .35, 2, 0, 0, radius * 1.4);
    const bossLight = enemy.phaseTwo ? '#ffe0a5' : ['#f0ad8f', '#e99bad', '#bd8cc8'][enemy.bossIndex || 0];
    blob.addColorStop(0, enemy.isBoss ? bossLight : enemy.hp > 1 ? '#c86076' : '#ad4866');
    blob.addColorStop(.58, enemy.isBoss ? '#79364f' : '#71314f');
    blob.addColorStop(1, enemy.isBoss ? '#29142e' : '#35152f');
    ctx.fillStyle = blob; ctx.fill();
    ctx.shadowBlur = 0;
    if (enemy.hitFlash > 0) {
      ctx.save(); ctx.globalAlpha = Math.min(1, enemy.hitFlash / .12);
      ctx.strokeStyle = '#fff1d4'; ctx.lineWidth = enemy.isBoss ? 3 : 2;
      ctx.shadowColor = '#ffe4be'; ctx.shadowBlur = 13;
      ctx.beginPath(); ctx.arc(0, 0, radius + 3, -.7, 1.55); ctx.stroke();
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(255,190,180,.82)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, 0, radius + 3, -.8, 1.4); ctx.stroke();
    if (enemy.isBoss) {
      ctx.strokeStyle = enemy.phaseTwo ? 'rgba(255,231,174,.95)' : 'rgba(255,219,178,.8)'; ctx.lineWidth = enemy.phaseTwo ? 2.2 : 1.6;
      ctx.beginPath(); ctx.arc(0, 0, radius + 9, enemy.phase * .4, enemy.phase * .4 + Math.PI * 1.45); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, radius + 13, -enemy.phase * .3, -enemy.phase * .3 + Math.PI * 1.1); ctx.stroke();
      const bossDetail = enemy.phaseTwo ? '#fff0c8' : ['#ffc69e', '#f5c7e0', '#c8bbff'][enemy.bossIndex || 0];
      ctx.strokeStyle = bossDetail; ctx.fillStyle = bossDetail; ctx.lineWidth = 1.5;
      if (enemy.bossIndex === 0) {
        for (let tendril = 0; tendril < 6; tendril += 1) {
          const angle = Math.PI * 2 * tendril / 6 + enemy.phase * .14;
          ctx.beginPath();
          ctx.moveTo(Math.cos(angle) * radius * .48, Math.sin(angle) * radius * .48);
          ctx.lineTo(Math.cos(angle) * radius * .98, Math.sin(angle) * radius * .82);
          ctx.stroke();
          ctx.beginPath(); ctx.arc(Math.cos(angle) * radius * .99, Math.sin(angle) * radius * .84, 2, 0, Math.PI * 2); ctx.fill();
        }
      } else if (enemy.bossIndex === 1) {
        for (let strand = -1; strand <= 1; strand += 1) {
          ctx.beginPath(); ctx.ellipse(0, 0, radius * .34, radius * .79, strand * .52 + enemy.phase * .12, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.beginPath(); ctx.arc(0, 0, radius * .31, 0, Math.PI * 2); ctx.stroke();
      } else {
        for (let petal = 0; petal < 5; petal += 1) {
          const angle = Math.PI * 2 * petal / 5 + enemy.phase * .18;
          ctx.save(); ctx.rotate(angle);
          ctx.beginPath(); ctx.moveTo(0, -radius * .18);
          ctx.bezierCurveTo(radius * .28, -radius * .48, radius * .24, -radius * .83, 0, -radius * .92);
          ctx.bezierCurveTo(-radius * .24, -radius * .83, -radius * .28, -radius * .48, 0, -radius * .18);
          ctx.stroke(); ctx.restore();
        }
        ctx.beginPath(); ctx.arc(0, 0, radius * .29, 0, Math.PI * 2); ctx.stroke();
      }
      for (let satellite = 0; satellite < 4; satellite += 1) {
        const angle = enemy.phase * (enemy.phaseTwo ? .8 : .42) + Math.PI * 2 * satellite / 4;
        const satelliteX = Math.cos(angle) * (radius + 11);
        const satelliteY = Math.sin(angle) * (radius + 11) * .82;
        ctx.fillStyle = enemy.phaseTwo ? '#fff0c8' : '#f5c7aa';
        ctx.beginPath(); ctx.arc(satelliteX, satelliteY, enemy.phaseTwo ? 2.8 : 2, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.strokeStyle = 'rgba(255,213,192,.36)'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.ellipse(0, 0, radius * .58, radius * .78, -.35, -.5, 2.5); ctx.stroke();
    const core = ctx.createRadialGradient(-radius * .08, -radius * .1, 1, 0, 0, radius * .48);
    core.addColorStop(0, 'rgba(255,218,191,.95)');
    core.addColorStop(.25, 'rgba(244,132,145,.83)');
    core.addColorStop(1, 'rgba(225,91,126,0)');
    ctx.fillStyle = core; ctx.beginPath(); ctx.arc(0, 0, radius * .5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,235,208,.9)';
    ctx.beginPath(); ctx.arc(-radius * .1, -radius * .16, 1.6, 0, Math.PI * 2); ctx.fill();
    if (enemy.hp > 1) {
      ctx.strokeStyle = 'rgba(255,226,197,.88)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, 0, radius * .74, -.6, 2.6); ctx.stroke();
      ctx.fillStyle = '#ffe5c5'; ctx.beginPath(); ctx.arc(radius * .68, -radius * .29, 2.1, 0, Math.PI * 2); ctx.fill();
      if (!enemy.isBoss) {
        for (let pip = 0; pip < enemy.hp; pip += 1) {
          ctx.fillStyle = '#ffe4bc'; ctx.shadowColor = '#ffe4bc'; ctx.shadowBlur = 5;
          ctx.beginPath(); ctx.arc((pip - (enemy.hp - 1) / 2) * 7, -radius - 8, 2.1, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function drawPlayer() {
    const x = game.playerX;
    const y = 502;
    ctx.save();
    const travel = Math.min(1, Math.abs(game.moveSpeed) / 430);
    const trailDirection = Math.sign(game.moveSpeed) || game.lastMoveDir;
    if (travel > .08 && !state.options.reducedMotion) {
      const trail = ctx.createLinearGradient(x - trailDirection * 52, y + 4, x - trailDirection * 12, y + 4);
      trail.addColorStop(0, 'rgba(255,220,184,0)');
      trail.addColorStop(.7, `rgba(255,216,180,${.22 * travel})`);
      trail.addColorStop(1, `rgba(255,241,207,${.55 * travel})`);
      ctx.strokeStyle = trail; ctx.lineWidth = 5 + travel * 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - trailDirection * (52 + travel * 10), y + 5); ctx.lineTo(x - trailDirection * 13, y + 5); ctx.stroke();
      ctx.fillStyle = `rgba(255,231,196,${.28 * travel})`;
      ctx.beginPath(); ctx.ellipse(x - trailDirection * 18, y + 11, 19 * travel, 5 * travel, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (travel > .04 && !state.options.reducedMotion) {
      ctx.translate(x, y);
      ctx.rotate(trailDirection * travel * .16);
      ctx.translate(-x, -y);
    }
    if (game.invulnerable > 0 && !state.options.reducedMotion) ctx.globalAlpha = .45 + .55 * Math.abs(Math.sin(game.clock * 22));
    const firing = heldFire.size > 0 && !game.paused;
    const muzzle = Math.min(1, game.muzzleFlash / .09);
    if (muzzle > 0) {
      ctx.save(); ctx.globalAlpha = muzzle;
      ctx.shadowColor = '#fff0c7'; ctx.shadowBlur = 22;
      ctx.fillStyle = 'rgba(255,243,207,.9)';
      ctx.beginPath(); ctx.ellipse(x, y - 19, 4 + muzzle * 3, 8 + muzzle * 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (game.dashTimer > 0) {
      const alpha = game.dashTimer / .28;
      ctx.save(); ctx.globalAlpha *= alpha; ctx.strokeStyle = 'rgba(255,238,202,.76)'; ctx.lineWidth = 6;
      ctx.shadowColor = '#ffe1bd'; ctx.shadowBlur = 16; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - game.lastMoveDir * 62, y + 4); ctx.lineTo(x - game.lastMoveDir * 18, y + 4); ctx.stroke(); ctx.restore();
    }
    ctx.shadowColor = firing ? 'rgba(255,225,175,.95)' : 'rgba(255,196,159,.8)'; ctx.shadowBlur = firing ? 30 : 22;
    const glow = ctx.createRadialGradient(x, y, 1, x, y, 27);
    glow.addColorStop(0, firing ? 'rgba(255,249,220,.88)' : 'rgba(255,239,209,.7)'); glow.addColorStop(1, 'rgba(255,173,153,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, 28, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = firing ? 'rgba(255,236,201,.68)' : 'rgba(255,221,194,.38)';
    ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(x, y + 3, 22, 10, -.07, .12, Math.PI - .12); ctx.stroke();
    ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.moveTo(x, y - 19); ctx.bezierCurveTo(x - 7, y - 7, x - 16, y + 2, x - 13, y + 10);
    ctx.bezierCurveTo(x - 10, y + 20, x + 10, y + 20, x + 13, y + 10); ctx.bezierCurveTo(x + 16, y + 2, x + 7, y - 7, x, y - 19); ctx.closePath();
    const core = ctx.createLinearGradient(x - 12, y - 14, x + 11, y + 17);
    core.addColorStop(0, '#fff0cc'); core.addColorStop(.5, '#f4ad9f'); core.addColorStop(1, '#d5677d');
    ctx.fillStyle = core; ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#79304e'; ctx.beginPath(); ctx.arc(x - 4, y + 2, 1.5, 0, Math.PI * 2); ctx.arc(x + 4, y + 2, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,248,222,.9)'; ctx.beginPath(); ctx.ellipse(x - 4, y - 7, 2.6, 5.5, -.38, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawWarnings() {
    game.warnings.forEach((warning) => {
      const progress = 1 - warning.time / warning.maxTime;
      const length = Math.min(520, (H - warning.y) / Math.max(.25, warning.vy));
      const telegraphOffsets = warning.pattern === 2 ? warning.phaseTwo ? [-.48, 0, .48] : [-.42, 0, .42]
        : warning.pattern === 1 ? warning.phaseTwo ? [-.38, 0, .38] : [-.28, 0, .28]
          : warning.phaseTwo ? [-.32, 0, .32] : [0];
      ctx.save();
      ctx.globalAlpha = .18 + .58 * progress;
      ctx.strokeStyle = warning.spread ? '#ffe1ad' : '#ffb1b0';
      ctx.shadowColor = warning.spread ? '#ffd590' : '#ff898f';
      ctx.shadowBlur = 12;
      ctx.lineWidth = warning.spread ? 3.5 : 2.4;
      ctx.setLineDash([9, 8]);
      telegraphOffsets.forEach((offset, index) => {
        const angle = Math.atan2(warning.vy, warning.vx) + offset;
        const alpha = ctx.globalAlpha;
        ctx.globalAlpha = index === 1 || telegraphOffsets.length === 1 ? alpha : alpha * .48;
        ctx.beginPath(); ctx.moveTo(warning.x, warning.y);
        ctx.lineTo(warning.x + Math.cos(angle) * length, warning.y + Math.sin(angle) * length); ctx.stroke();
      });
      ctx.setLineDash([]);
      ctx.fillStyle = '#fff0cf'; ctx.beginPath(); ctx.arc(warning.x, warning.y, 3 + progress * 3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
  }

  function drawEnemyShots() {
    game.enemyShots.forEach((shot) => {
      ctx.save();
      const tailX = shot.x - shot.vx * .055;
      const tailY = shot.y - shot.vy * .055;
      const trail = ctx.createLinearGradient(tailX, tailY, shot.x, shot.y);
      const trailColor = shot.isBoss ? '255,211,146' : '255,145,169';
      trail.addColorStop(0, `rgba(${trailColor},0)`);
      trail.addColorStop(1, `rgba(${trailColor},.66)`);
      ctx.strokeStyle = trail; ctx.lineWidth = shot.isBoss ? 4 : 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tailX, tailY); ctx.lineTo(shot.x, shot.y); ctx.stroke();
      ctx.shadowColor = shot.isBoss ? '#ffd08b' : '#ff879a'; ctx.shadowBlur = 15;
      ctx.fillStyle = shot.isBoss ? '#ffe0ad' : '#ffadb0';
      ctx.beginPath(); ctx.arc(shot.x, shot.y, shot.radius + 2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = shot.isBoss ? 'rgba(255,245,213,.92)' : 'rgba(255,233,224,.8)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(shot.x, shot.y, shot.radius + 2, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#74314e'; ctx.beginPath(); ctx.arc(shot.x, shot.y, shot.radius * .58, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
  }

  function drawOrbitals() {
    const count = game.build.orbit * 2;
    if (!count) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,222,191,.18)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(game.playerX, 502, 76, 48, 0, 0, Math.PI * 2); ctx.stroke();
    for (let index = 0; index < count; index += 1) {
      const angle = game.orbitAngle + Math.PI * 2 * index / count;
      const x = game.playerX + Math.cos(angle) * 76;
      const y = 502 + Math.sin(angle) * 48;
      ctx.shadowColor = '#ffdfa8'; ctx.shadowBlur = 15;
      ctx.fillStyle = '#fff0ca'; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#dd7180'; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawGame() {
    if (!ctx || !canvas.width) return;
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    drawBackground();
    const shake = state.options.reducedMotion ? 0 : game.shake;
    ctx.save();
    if (shake > 0) ctx.translate(Math.sin(game.clock * 63) * shake * .42, Math.cos(game.clock * 57) * shake * .3);
    drawWarnings();
    game.shots.forEach((shot) => {
      ctx.save();
      const tailX = shot.x - shot.vx / 470 * shot.trail;
      const tailY = shot.y - shot.vy / 470 * shot.trail;
      const tail = ctx.createLinearGradient(tailX, tailY, shot.x, shot.y);
      tail.addColorStop(0, 'rgba(255,200,170,0)'); tail.addColorStop(.48, 'rgba(255,194,167,.38)'); tail.addColorStop(1, 'rgba(255,239,208,.95)');
      ctx.strokeStyle = tail; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tailX, tailY); ctx.lineTo(shot.x, shot.y); ctx.stroke();
      ctx.shadowColor = '#ffe1bd'; ctx.shadowBlur = 15;
      ctx.fillStyle = '#fff4db'; ctx.beginPath(); ctx.arc(shot.x, shot.y, 4.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(shot.x - 1, shot.y - 1, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
    drawEnemyShots();
    game.enemies.forEach(drawEnemy);
    game.rings.forEach((ring) => {
      const alpha = Math.max(0, ring.life / ring.maxLife);
      ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = ring.color; ctx.lineWidth = 2.2 * alpha + .6;
      ctx.shadowColor = ring.color; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    });
    game.particles.forEach((particle) => {
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      ctx.shadowColor = particle.color; ctx.shadowBlur = 7;
      ctx.fillStyle = particle.color; ctx.beginPath(); ctx.arc(particle.x, particle.y, particle.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    game.popTexts.forEach((pop) => {
      const alpha = Math.min(1, pop.life / .22);
      ctx.save(); ctx.globalAlpha = alpha; ctx.textAlign = 'center'; ctx.font = '700 10px Segoe UI, Arial';
      ctx.fillStyle = '#fff0d5'; ctx.shadowColor = '#d95978'; ctx.shadowBlur = 10;
      ctx.fillText(pop.text, pop.x, pop.y); ctx.restore();
    });
    drawOrbitals();
    drawPlayer();
    const boss = game.enemies.find((enemy) => enemy.isBoss);
    if (boss) {
      ctx.save(); ctx.fillStyle = 'rgba(255,238,221,.84)'; ctx.font = '700 9px Segoe UI, Arial'; ctx.textAlign = 'center';
      ctx.fillText(boss.name.toUpperCase(), boss.x, boss.y - boss.radius - 15); ctx.restore();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(255,239,226,.55)'; ctx.font = '9px Segoe UI, Arial'; ctx.textAlign = 'center';
    ctx.fillText('CORRIENTE MENSTRUAL', W / 2, 25);
  }

  function startRun() {
    game.inProgress = true;
    game.active = false;
    game.paused = false;
    game.waveIndex = state.progressWave >= wavePlan.length ? 0 : state.progressWave;
    game.kills = 0;
    game.playerX = W / 2;
    game.moveTargetX = W / 2; game.lastMoveDir = 1;
    game.moveSpeed = 0; game.shake = 0; game.muzzleFlash = 0;
    game.maxHealth = 3; game.health = game.maxHealth; game.invulnerable = 0;
    game.dashCooldown = 0; game.dashTimer = 0; game.dashCount = 0; game.orbitAngle = 0;
    game.enemyNextId = 0;
    game.build = { split: 0, piercing: 0, rapid: 0, orbit: 0, vitality: 0, dash: 0 };
    game.enemies = []; game.shots = []; game.enemyShots = []; game.warnings = [];
    game.particles = []; game.rings = []; game.popTexts = [];
    game.pointerDown = false; game.combo = 0; game.comboTimer = 0;
    clearHeldFire();
    document.querySelector('#gameover-overlay').classList.add('hidden');
    document.querySelector('#upgrade-modal').classList.add('hidden');
    document.querySelector('#wave-modal').classList.add('hidden');
    document.querySelector('#start-overlay').classList.remove('hidden');
    document.querySelector('#pause-overlay').classList.add('hidden');
    document.querySelector('#overlay-chapter').textContent = `CAPÍTULO ${Math.floor(game.waveIndex / 3) + 1}, ${wavePlan[game.waveIndex].chapter.toUpperCase()}`;
    document.querySelector('#start-overlay h2').textContent = wavePlan[game.waveIndex].name;
    document.querySelector('#overlay-story').textContent = chapterBriefings[Math.floor(game.waveIndex / 3)];
    document.querySelector('#begin-wave').textContent = `Empezar oleada ${game.waveIndex + 1}`;
    updateDashButton();
    setView('arena');
    updateHud();
    resizeCanvas();
  }

  function beginWave(index) {
    game.waveIndex = index;
    game.active = true; game.paused = false; game.lastTime = 0;
    game.kills = 0; game.spawned = 0; game.spawnTimer = .35;
    game.enemies = []; game.shots = []; game.enemyShots = []; game.warnings = [];
    game.particles = []; game.rings = []; game.popTexts = [];
    game.combo = 0; game.comboTimer = 0; game.pointerDown = false;
    game.shake = 0; game.moveSpeed = 0; game.muzzleFlash = 0;
    game.moveTargetX = game.playerX; game.dashCooldown = 0; game.dashTimer = 0;
    clearHeldFire();
    game.fireCooldown = 0;
    document.querySelector('#start-overlay').classList.add('hidden');
    document.querySelector('#pause-overlay').classList.add('hidden');
    document.querySelector('#gameover-overlay').classList.add('hidden');
    document.querySelector('#boss-health-shell').classList.add('hidden');
    updateHud();
    updateDashButton();
    if (game.raf) cancelAnimationFrame(game.raf);
    game.raf = requestAnimationFrame(loop);
  }

  function spawnEnemy() {
    const plan = wavePlan[game.waveIndex];
    const isBoss = Boolean(plan.boss && game.spawned === plan.count - 1);
    const armored = !isBoss && plan.hpEvery > 0 && (game.spawned + 1) % plan.hpEvery === 0;
    const radius = isBoss ? 34 : armored ? 23 : 17;
    const x = isBoss ? W / 2 : 48 + Math.random() * 264;
    const direction = Math.random() > .5 ? 1 : -1;
    const bossHealth = isBoss ? 10 + Math.floor(game.waveIndex / 3) * 4 : 0;
    game.enemies.push({
      x, y: isBoss ? 105 : 55 + Math.random() * 55, radius,
      hp: isBoss ? bossHealth : armored ? 2 : 1,
      maxHp: isBoss ? bossHealth : armored ? 2 : 1,
      isBoss,
      bossIndex: isBoss ? Math.floor(game.waveIndex / 3) : 0,
      name: isBoss ? plan.bossName : '',
      vx: direction * (isBoss ? 38 : 17 + Math.random() * 24),
      vy: isBoss ? 0 : plan.speed * (.55 + Math.random() * .38),
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - .5) * 1.2,
      phase: Math.random() * 6,
      phaseTwo: false,
      hitFlash: 0,
      attackTimer: isBoss ? 1 : 1.1 + Math.random() * 1.2,
      orbitCooldown: 0,
      id: game.enemyNextId++
    });
    game.spawned += 1;
    if (isBoss) {
      game.rings.push({ x, y: game.enemies[game.enemies.length - 1].y, radius: 24, life: .5, maxLife: .5, color: '#ffe0ad' });
      burst(x, game.enemies[game.enemies.length - 1].y, 18, '#ffcda4');
      document.querySelector('#boss-health-shell').classList.remove('hidden');
      updateBossHud(game.enemies[game.enemies.length - 1]);
      document.querySelector('#game-status').textContent = `GUARDIÁN: ${plan.bossName}. Esquiva su línea de marea.`;
      if (state.options.vibration && 'vibrate' in navigator) navigator.vibrate([45, 35, 70]);
    }
  }

  function loop(timestamp) {
    if (!game.active) return;
    if (!game.lastTime) game.lastTime = timestamp;
    const dt = Math.min(.04, (timestamp - game.lastTime) / 1000);
    game.lastTime = timestamp;
    game.clock += dt;
    if (!game.paused) updateGame(dt);
    drawGame();
    if (game.active) game.raf = requestAnimationFrame(loop);
  }

  function updateGame(dt) {
    const plan = wavePlan[game.waveIndex];
    game.shake = Math.max(0, game.shake - dt * 18);
    game.muzzleFlash = Math.max(0, game.muzzleFlash - dt);
    game.dashCooldown = Math.max(0, game.dashCooldown - dt);
    game.invulnerable = Math.max(0, game.invulnerable - dt);
    game.dashTimer = Math.max(0, game.dashTimer - dt);
    if (game.pointerDown) {
      const delta = game.moveTargetX - game.playerX;
      const step = Math.sign(delta) * Math.min(Math.abs(delta), 430 * dt);
      if (step) game.lastMoveDir = Math.sign(step);
      game.moveSpeed = dt > 0 ? step / dt : 0;
      game.playerX = Math.max(38, Math.min(W - 38, game.playerX + step));
    } else {
      game.moveSpeed = 0;
    }
    game.spawnTimer -= dt;
    if (game.spawned < plan.count && game.spawnTimer <= 0) {
      spawnEnemy();
      game.spawnTimer = Math.max(.48, .95 - game.waveIndex * .13);
    }
    game.fireCooldown = Math.max(0, game.fireCooldown - dt);
    if (heldFire.size > 0 && game.fireCooldown <= 0) shoot();
    game.orbitAngle += dt * (2.7 + game.build.orbit * .35);
    if (game.comboTimer > 0) {
      game.comboTimer = Math.max(0, game.comboTimer - dt);
      document.querySelector('#combo-badge').classList.toggle('hidden', game.combo < 2 || game.comboTimer <= 0);
    } else {
      game.combo = 0;
      document.querySelector('#combo-badge').classList.add('hidden');
    }
    game.shots = game.shots.filter((shot) => {
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      return shot.y > 30 && shot.x > -24 && shot.x < W + 24;
    });
    game.enemies.forEach((enemy) => {
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
      enemy.x += enemy.vx * dt;
      enemy.angle += enemy.spin * dt;
      enemy.phase += dt;
      enemy.orbitCooldown = Math.max(0, enemy.orbitCooldown - dt);
      if (enemy.isBoss) {
        enemy.y = 108 + Math.sin(enemy.phase * (enemy.phaseTwo ? 2.2 : 1.3)) * (enemy.phaseTwo ? 18 : 11);
        if (enemy.x < 62 || enemy.x > W - 62) enemy.vx *= -1;
      } else {
        enemy.y += enemy.vy * dt;
        enemy.x += Math.sin(enemy.phase * 1.7) * 8 * dt;
        if (enemy.x < 42 || enemy.x > W - 42) enemy.vx *= -1;
        if (enemy.y > 430 || enemy.y < 55) enemy.vy *= -1;
      }
      enemy.attackTimer -= dt;
      if (enemy.attackTimer <= 0) {
        queueEnemyAttack(enemy);
        const chapter = Math.floor(game.waveIndex / 3);
        enemy.attackTimer = enemy.isBoss ? [1.6, 1.3, 1.08][chapter] * (enemy.phaseTwo ? .66 : 1) : 2.7 + Math.random() * .7;
      }
    });
    for (let warningIndex = game.warnings.length - 1; warningIndex >= 0; warningIndex -= 1) {
      const warning = game.warnings[warningIndex];
      warning.time -= dt;
      if (warning.time <= 0) {
        const baseAngle = Math.atan2(warning.vy, warning.vx);
        const spread = warning.pattern === 0 ? warning.phaseTwo ? [-.42, -.21, 0, .21, .42] : [-.23, 0, .23]
          : warning.pattern === 1 ? warning.phaseTwo ? [-.6, -.4, -.2, 0, .2, .4, .6] : [-.48, -.24, 0, .24, .48]
            : warning.pattern === 2 ? warning.phaseTwo ? [-.8, -.6, -.4, -.2, 0, .2, .4, .6, .8] : [-.64, -.43, -.22, 0, .22, .43, .64]
              : [0];
        spread.forEach((offset) => {
          const angle = baseAngle + offset;
          const speed = warning.pattern === 1 ? warning.phaseTwo ? 180 : 164 : warning.pattern === 2 ? warning.phaseTwo ? 210 : 198 : warning.spread ? warning.phaseTwo ? 200 : 180 : 205;
          game.enemyShots.push({ x: warning.x, y: warning.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, radius: warning.spread ? 6 : 5, isBoss: warning.spread });
        });
        game.warnings.splice(warningIndex, 1);
      }
    }
    for (let shotIndex = game.enemyShots.length - 1; shotIndex >= 0; shotIndex -= 1) {
      const shot = game.enemyShots[shotIndex];
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      if (shot.y > H + 25 || shot.x < -25 || shot.x > W + 25) {
        game.enemyShots.splice(shotIndex, 1);
        continue;
      }
      if (game.invulnerable <= 0 && Math.hypot(shot.x - game.playerX, shot.y - 502) < shot.radius + 16) {
        game.enemyShots.splice(shotIndex, 1);
        if (damagePlayer()) return;
      }
    }
    for (let shotIndex = game.shots.length - 1; shotIndex >= 0; shotIndex -= 1) {
      const shot = game.shots[shotIndex];
      const enemy = game.enemies.find((target) => !shot.hitIds.includes(target.id) && Math.hypot(target.x - shot.x, target.y - shot.y) < target.radius + shot.radius + 2);
      if (enemy) {
        shot.hitIds.push(enemy.id);
        if (shot.pierceRemaining > 0) shot.pierceRemaining -= 1;
        else game.shots.splice(shotIndex, 1);
        if (damageEnemy(enemy, 1, shot.x, shot.y)) return;
      }
    }
    if (updateOrbitals(dt)) return;
    game.particles.forEach((particle) => {
      particle.x += particle.vx * dt; particle.y += particle.vy * dt;
      particle.vy += 13 * dt; particle.life -= dt;
    });
    game.particles = game.particles.filter((particle) => particle.life > 0);
    game.rings.forEach((ring) => { ring.radius += 115 * dt; ring.life -= dt; });
    game.rings = game.rings.filter((ring) => ring.life > 0);
    game.popTexts.forEach((pop) => { pop.y -= 22 * dt; pop.life -= dt; });
    game.popTexts = game.popTexts.filter((pop) => pop.life > 0);
    updateDashButton();
  }

  function queueEnemyAttack(enemy) {
    const dx = game.playerX - enemy.x;
    const dy = 486 - enemy.y;
    const distance = Math.max(1, Math.hypot(dx, dy));
    const pattern = enemy.isBoss ? Math.floor(game.waveIndex / 3) : -1;
    game.warnings.push({ x: enemy.x, y: enemy.y + enemy.radius * .4, vx: dx / distance, vy: dy / distance, time: enemy.isBoss ? .62 : .48, maxTime: enemy.isBoss ? .62 : .48, spread: enemy.isBoss, phaseTwo: enemy.phaseTwo, pattern });
  }

  function damageEnemy(enemy, damage, x, y) {
    enemy.hp -= damage;
    enemy.hitFlash = .12;
    game.rings.push({ x, y, radius: 5, life: .24, maxLife: .24, color: '#ffe0bd' });
    burst(x, y, 4, '#ffd8be');
    game.shake = Math.max(game.shake, enemy.isBoss ? 2.4 : 1.1);
    playTone(enemy.hp <= 0 ? 540 : 390, .07);
    if (enemy.isBoss) {
      updateBossHud(enemy);
      if (enemy.hp > 0 && !enemy.phaseTwo && enemy.hp <= enemy.maxHp * .5) {
        enemy.phaseTwo = true;
        enemy.vx *= 1.45;
        enemy.attackTimer = .35;
        game.shake = Math.max(game.shake, 6);
        game.rings.push({ x: enemy.x, y: enemy.y, radius: 18, life: .55, maxLife: .55, color: '#ffc38d' });
        burst(enemy.x, enemy.y, 24, '#ffc38d');
        game.popTexts.push({ x: enemy.x, y: enemy.y - enemy.radius - 12, text: 'SEGUNDA MAREA', life: .95, maxLife: .95 });
        document.querySelector('#game-status').textContent = `SEGUNDA MAREA: ${enemy.name}. La guardiana acelera sus ataques.`;
        playTone(760, .18);
        if (state.options.vibration && 'vibrate' in navigator) navigator.vibrate([35, 35, 60]);
      }
    }
    if (enemy.hp > 0) return false;
    burst(enemy.x, enemy.y, enemy.isBoss ? 32 : 12, enemy.isBoss ? '#ffca9e' : '#f3a08f');
    if (enemy.isBoss) game.shake = Math.max(game.shake, 9);
    game.enemies.splice(game.enemies.indexOf(enemy), 1);
    if (enemy.isBoss) document.querySelector('#boss-health-shell').classList.add('hidden');
    if (game.comboTimer <= 0) game.combo = 0;
    game.combo += 1;
    game.comboTimer = 1.7;
    document.querySelector('#combo-count').textContent = `x${game.combo}`;
    document.querySelector('#combo-badge').classList.toggle('hidden', game.combo < 2);
    game.popTexts.push({ x: enemy.x, y: enemy.y - enemy.radius, text: enemy.isBoss ? '¡JEFE VENCIDO!' : game.combo > 1 ? `COMBO x${game.combo}` : '¡IMPACTO!', life: .8, maxLife: .8 });
    game.kills += 1;
    document.querySelector('#kill-count').textContent = game.kills;
    const progress = Math.round(game.kills / waveGoal() * 100);
    document.querySelector('#wave-progress-bar').style.width = `${progress}%`;
    document.querySelector('.wave-progress').setAttribute('aria-valuenow', progress);
    if (game.kills >= waveGoal()) {
      finishWave();
      return true;
    }
    return false;
  }

  function damagePlayer() {
    if (game.invulnerable > 0) return false;
    game.health = Math.max(0, game.health - 1);
    game.invulnerable = .95;
    game.shake = Math.max(game.shake, 7);
    game.rings.push({ x: game.playerX, y: 502, radius: 8, life: .32, maxLife: .32, color: '#ff9a9f' });
    burst(game.playerX, 502, 10, '#f8a49d');
    document.querySelector('#health-count').textContent = '♥'.repeat(game.health) + '♡'.repeat(Math.max(0, game.maxHealth - game.health));
    document.querySelector('#health-badge').setAttribute('aria-label', `Vida de Luma: ${game.health} de ${game.maxHealth}`);
    document.body.classList.toggle('low-health', game.health <= 1);
    playTone(190, .16);
    if (state.options.vibration && 'vibrate' in navigator) navigator.vibrate(30);
    if (game.health <= 0) {
      endRun();
      return true;
    }
    return false;
  }

  function updateOrbitals(dt) {
    const count = game.build.orbit * 2;
    if (!count) return false;
    for (const enemy of [...game.enemies]) {
      if (enemy.orbitCooldown > 0) continue;
      for (let index = 0; index < count; index += 1) {
        const angle = game.orbitAngle + Math.PI * 2 * index / count;
        const x = game.playerX + Math.cos(angle) * 76;
        const y = 502 + Math.sin(angle) * 48;
        if (Math.hypot(enemy.x - x, enemy.y - y) < enemy.radius + 7) {
          enemy.orbitCooldown = .58;
          if (damageEnemy(enemy, 1, x, y)) return true;
          break;
        }
      }
    }
    return false;
  }

  function burst(x, y, count, color) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 24 + Math.random() * 90;
      game.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: 1.5 + Math.random() * 2.3, life: .35 + Math.random() * .45, maxLife: .8, color });
    }
  }

  function shoot() {
    if (!game.active || game.paused || game.fireCooldown > 0) return;
    game.fireCooldown = Math.max(.085, .155 - game.build.rapid * .022);
    game.muzzleFlash = .09;
    const splitLevel = game.build.split;
    const shotCount = 1 + splitLevel * 2;
    const spread = splitLevel * .14;
    for (let index = 0; index < shotCount; index += 1) {
      const ratio = shotCount === 1 ? 0 : index / (shotCount - 1) * 2 - 1;
      const angle = ratio * spread;
      game.shots.push({
        x: game.playerX, y: 482, vx: Math.sin(angle) * 470, vy: -Math.cos(angle) * 470,
        radius: 7, trail: 30, pierceRemaining: game.build.piercing, hitIds: []
      });
    }
    playTone(460, .045);
  }

  function dash(direction = game.lastMoveDir) {
    if (!game.active || game.paused || game.dashCooldown > 0) return;
    const origin = game.playerX;
    direction ||= game.playerX < W / 2 ? 1 : -1;
    game.lastMoveDir = direction;
    const distance = 94 + game.build.dash * 24;
    game.playerX = Math.max(38, Math.min(W - 38, game.playerX + direction * distance));
    game.moveSpeed = direction * 620;
    game.moveTargetX = game.playerX;
    game.dashTimer = .28;
    game.shake = Math.max(game.shake, 2.2);
    game.invulnerable = Math.max(game.invulnerable, .55);
    game.dashCooldown = Math.max(.65, 1.55 - game.build.dash * .25);
    game.dashCount += 1;
    burst(origin, 502, 8, '#f8c8a6');
    burst(game.playerX, 502, 8, '#fff0c8');
    if (state.options.vibration && 'vibrate' in navigator) navigator.vibrate(12);
    playTone(690, .1);
    updateDashButton();
  }

  function updateDashButton() {
    const button = document.querySelector('#dash-button');
    if (!button) return;
    const ready = game.active && !game.paused && game.dashCooldown <= 0;
    const cooling = game.active && !game.paused && game.dashCooldown > 0;
    const label = cooling ? `${game.dashCooldown.toFixed(1)} s` : 'Impulso';
    const ariaLabel = ready ? 'Impulso evasivo, disponible' : cooling ? `Impulso evasivo, espera ${game.dashCooldown.toFixed(1)} segundos` : 'Impulso evasivo, no disponible ahora';
    button.disabled = !ready;
    const labelNode = document.querySelector('#dash-label');
    if (labelNode.textContent !== label) labelNode.textContent = label;
    if (button.getAttribute('aria-label') !== ariaLabel) button.setAttribute('aria-label', ariaLabel);
    button.classList.toggle('dash-ready', ready);
  }

  function finishWave() {
    game.active = false;
    game.paused = false;
    game.inProgress = true;
    clearHeldFire();
    game.pointerDown = false;
    game.health = Math.min(game.maxHealth, game.health + 1);
    game.dashCooldown = 0;
    updateHud();
    if (game.raf) cancelAnimationFrame(game.raf);
    game.raf = 0;
    state.wavesCleared += 1;
    state.bestKills += game.kills;
    state.progressWave = Math.max(state.progressWave, game.waveIndex + 1);
    const unlockedArchiveId = { 2: 'lining', 5: 'waves', 8: 'shadows' }[game.waveIndex];
    if (unlockedArchiveId && !state.archive.includes(unlockedArchiveId)) state.archive.push(unlockedArchiveId);
    saveState();
    renderHome();
    const chapterComplete = game.waveIndex % 3 === 2;
    const campaignComplete = game.waveIndex === wavePlan.length - 1;
    document.querySelector('#modal-eyebrow').textContent = campaignComplete ? 'CAMPAÑA COMPLETADA' : chapterComplete ? `CAPÍTULO ${Math.floor(game.waveIndex / 3) + 1} COMPLETADO` : `OLEADA ${game.waveIndex + 1} DESPEJADA`;
    document.querySelector('#wave-modal-title').textContent = campaignComplete ? 'La marea sigue su curso' : chapterComplete ? 'Guardián vencido' : 'Oleada superada';
    document.querySelector('#wave-modal-copy').textContent = campaignComplete
      ? 'Has sobrevivido a los tres capítulos y vencido a las criaturas guardianas.'
      : chapterComplete
        ? `Superaste ${wavePlan[game.waveIndex].chapter.toLowerCase()}. Luma recupera un corazón.`
        : 'Luma recupera un corazón para la siguiente oleada.';
    document.querySelector('#modal-next').textContent = campaignComplete ? 'Volver al inicio' : 'Elegir mejora';
    document.querySelector('#modal-home').classList.toggle('hidden', campaignComplete);
    document.querySelector('#wave-modal').classList.remove('hidden');
    updateDashButton();
    document.querySelector('#modal-next').focus();
    if (state.options.vibration && 'vibrate' in navigator) navigator.vibrate([25, 40, 45]);
    playTone(523, .16); window.setTimeout(() => playTone(659, .19), 100);
  }

  function openUpgradePicker() {
    const choices = document.querySelector('#upgrade-choices');
    const available = upgradeCatalog.filter((upgrade) => game.build[upgrade.id] < upgrade.max);
    for (let index = available.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      [available[index], available[swap]] = [available[swap], available[index]];
    }
    choices.innerHTML = '';
    available.slice(0, 3).forEach((upgrade) => {
      const level = game.build[upgrade.id] + 1;
      const card = document.createElement('button');
      card.className = 'upgrade-choice';
      card.type = 'button';
      card.dataset.upgrade = upgrade.id;
      card.innerHTML = `<span class="upgrade-icon" aria-hidden="true">${upgrade.icon}</span><span class="upgrade-choice-copy"><b>${upgrade.name}</b><small>Nivel ${level} / ${upgrade.max}</small><span>${upgrade.description}</span></span><span class="upgrade-arrow" aria-hidden="true">›</span>`;
      choices.append(card);
    });
    document.querySelector('#upgrade-eyebrow').textContent = `OLEADA ${game.waveIndex + 1} · MUTACIÓN DE PULSO`;
    document.querySelector('#upgrade-title').textContent = 'Elige tu siguiente evolución';
    document.querySelector('#upgrade-modal').classList.remove('hidden');
    choices.querySelector('.upgrade-choice')?.focus();
  }

  function chooseUpgrade(id) {
    const upgrade = upgradeCatalog.find((entry) => entry.id === id);
    if (!upgrade || game.build[id] >= upgrade.max) return;
    game.build[id] += 1;
    if (id === 'vitality') {
      game.maxHealth += 1;
      game.health = Math.min(game.maxHealth, game.health + 1);
    }
    document.querySelector('#upgrade-modal').classList.add('hidden');
    playTone(660 + game.build[id] * 45, .15);
    beginWave(game.waveIndex + 1);
  }

  function endRun() {
    game.active = false;
    game.paused = false;
    game.inProgress = false;
    clearHeldFire();
    game.pointerDown = false;
    if (game.raf) cancelAnimationFrame(game.raf);
    game.raf = 0;
    document.querySelector('#pause-overlay').classList.add('hidden');
    document.querySelector('#gameover-copy').textContent = `La oleada ${game.waveIndex + 1} fue tu límite. El avance de las oleadas completadas queda guardado.`;
    document.querySelector('#gameover-overlay').classList.remove('hidden');
    updateDashButton();
    drawGame();
  }

  function pauseGame(force = false) {
    if (!game.active && !force) return;
    game.paused = true;
    clearHeldFire();
    game.pointerDown = false;
    updateDashButton();
    showPauseOverlay(true);
    drawGame();
  }

  function showPauseOverlay(show) {
    document.querySelector('#pause-overlay').classList.toggle('hidden', !show);
  }

  function resumeGame() {
    if (!game.inProgress) return;
    game.paused = false;
    document.querySelector('#pause-overlay').classList.add('hidden');
    updateDashButton();
    if (!game.active) {
      game.active = true; game.lastTime = 0;
      game.raf = requestAnimationFrame(loop);
    }
  }

  function closeWaveModal() { document.querySelector('#wave-modal').classList.add('hidden'); }

  function startOrResume() {
    if (game.inProgress && game.paused) {
      setView('arena');
      if (game.active) resumeGame();
      else {
        game.paused = false;
        document.querySelector('#pause-overlay').classList.add('hidden');
        document.querySelector('#start-overlay').classList.remove('hidden');
      }
      return;
    }
    startRun();
  }

  function startFiring(source) {
    if (!game.active || game.paused || heldFire.has(source)) return;
    heldFire.add(source);
    syncFireButton();
    shoot();
  }

  function stopFiring(source) {
    heldFire.delete(source);
    syncFireButton();
  }

  function syncFireButton() {
    const button = document.querySelector('#fire-pulse');
    const pressed = heldFire.has('button');
    button.classList.toggle('is-firing', pressed);
    button.setAttribute('aria-pressed', String(pressed));
    const label = pressed ? 'Pulso activo' : 'Mantener pulso';
    if (button.textContent !== label) button.textContent = label;
    document.body.classList.toggle('pulse-active', heldFire.size > 0);
  }

  function clearHeldFire() {
    heldFire.clear();
    syncFireButton();
  }

  function setPlayerFromPointer(event) {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width * W;
    game.moveTargetX = Math.max(38, Math.min(W - 38, x));
    return game.moveTargetX;
  }

  function initEvents() {
    document.querySelectorAll('[data-view]').forEach((button) => button.addEventListener('click', (event) => {
      event.preventDefault();
      setView(button.dataset.view);
    }));
    document.querySelector('#start-game').addEventListener('click', startOrResume);
    document.querySelector('#options-open').addEventListener('click', () => setView('options'));
    document.querySelector('#install-app').addEventListener('click', triggerInstall);
    document.querySelector('#install-help').addEventListener('click', triggerInstall);
    document.querySelector('#begin-wave').addEventListener('click', () => beginWave(game.waveIndex));
    document.querySelector('#pause-game').addEventListener('click', () => pauseGame());
    document.querySelector('#resume-wave').addEventListener('click', resumeGame);
    document.querySelector('#modal-next').addEventListener('click', () => {
      closeWaveModal();
      if (game.waveIndex < wavePlan.length - 1) {
        openUpgradePicker();
      } else {
        game.inProgress = false;
        setView('home');
      }
    });
    document.querySelector('#modal-home').addEventListener('click', () => {
      closeWaveModal();
      game.inProgress = false;
      setView('home');
    });
    document.querySelector('#upgrade-choices').addEventListener('click', (event) => {
      const choice = event.target.closest('[data-upgrade]');
      if (choice) chooseUpgrade(choice.dataset.upgrade);
    });
    document.querySelector('#restart-run').addEventListener('click', startRun);
    document.querySelector('#exit-run').addEventListener('click', () => {
      document.querySelector('#gameover-overlay').classList.add('hidden');
      setView('home');
    });

    canvas.addEventListener('pointerdown', (event) => {
      if (!game.active || game.paused) return;
      event.preventDefault();
      canvas.setPointerCapture(event.pointerId);
      game.pointerDown = true;
      game.pointerLastX = setPlayerFromPointer(event);
      game.pointerLastTime = event.timeStamp;
      startFiring('canvas');
    });
    canvas.addEventListener('pointermove', (event) => {
      if (!game.pointerDown || !game.active || game.paused) return;
      const x = setPlayerFromPointer(event);
      const distance = x - game.pointerLastX;
      const elapsed = event.timeStamp - game.pointerLastTime;
      if (elapsed > 0 && elapsed < 190 && Math.abs(distance) > 34) dash(Math.sign(distance));
      game.pointerLastX = x;
      game.pointerLastTime = event.timeStamp;
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) => canvas.addEventListener(name, () => {
      game.pointerDown = false;
      stopFiring('canvas');
    }));
    document.querySelector('#dash-button').addEventListener('click', dash);
    const pulseButton = document.querySelector('#fire-pulse');
    pulseButton.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      pulseButton.setPointerCapture(event.pointerId);
      startFiring('button');
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) => pulseButton.addEventListener(name, () => stopFiring('button')));
    window.addEventListener('blur', () => {
      clearHeldFire();
      game.pointerDown = false;
    });
    window.addEventListener('resize', resizeCanvas);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && game.active) pauseGame();
    });

    document.querySelector('#sound-toggle').addEventListener('change', (event) => setOption('sound', event.target.checked));
    document.querySelector('#vibration-toggle').addEventListener('change', (event) => setOption('vibration', event.target.checked));
    document.querySelector('#motion-toggle').addEventListener('change', (event) => setOption('reducedMotion', event.target.checked));
    document.querySelector('#text-toggle').addEventListener('change', (event) => setOption('largeText', event.target.checked));
    document.querySelector('#reset-progress').addEventListener('click', () => {
      if (!window.confirm('¿Quieres reiniciar el avance de campaña y el archivo de Marea Carmesí?')) return;
      state = JSON.parse(JSON.stringify(defaultState));
      game.active = false; game.paused = false; game.inProgress = false;
      clearHeldFire(); game.pointerDown = false;
      document.querySelector('#start-overlay').classList.remove('hidden');
      document.querySelector('#pause-overlay').classList.add('hidden');
      document.querySelector('#wave-modal').classList.add('hidden');
      document.querySelector('#gameover-overlay').classList.add('hidden');
      document.querySelector('#upgrade-modal').classList.add('hidden');
      saveState(); applyOptions(); renderHome(); renderArchive(); syncOptions();
      notify('El progreso de Marea Carmesí se reinició.');
    });
  }

  function init() {
    initAmbient();
    applyOptions();
    renderHome();
    renderArchive();
    syncOptions();
    initEvents();
    setupAppShell();
    updateDashButton();
    window.requestAnimationFrame(resizeCanvas);
  }

  init();
})();
