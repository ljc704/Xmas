/**
 * 聖誕節 30 秒滑動接禮物互動網頁 — 遊戲主程式
 * 包含：Canvas 高解析度渲染、觸控/滑鼠/鍵盤控制、粒子特效、
 * Web Audio 合成音效、階段過場與拆禮物互動邏輯。
 */

(() => {
  "use strict";

  const CFG = window.GAME_CONFIG || GAME_CONFIG;
  const UI = CFG.ui || {};
  const GP = CFG.gameplay || {
    targetScore: 100,
    milestone1Score: 30,
    milestone2Score: 65,
    starScore: 5,
    giftScore: 10,
    specialScore: 15
  };

  /* ==========================================================================
     Web Audio API 八音盒／鈴鐺合成音效引擎（零外部音檔）
     ========================================================================== */
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
      this.starNoteIdx = 0;
    }

    unlock() {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    playBellNote(freq, startTime, duration = 0.45, volume = 0.14) {
      if (this.muted || !this.ctx) return;

      const osc = this.ctx.createOscillator();
      const overtone = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const overtoneGain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, startTime);

      overtone.type = "triangle";
      overtone.frequency.setValueAtTime(freq * 2, startTime);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(volume, startTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      overtoneGain.gain.setValueAtTime(0.0001, startTime);
      overtoneGain.gain.linearRampToValueAtTime(volume * 0.22, startTime + 0.008);
      overtoneGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration * 0.55);

      osc.connect(gain);
      overtone.connect(overtoneGain);
      overtoneGain.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(startTime);
      overtone.start(startTime);
      osc.stop(startTime + duration + 0.04);
      overtone.stop(startTime + duration + 0.04);
    }

    playCatchStar() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const freq = this.pentatonic[this.starNoteIdx % this.pentatonic.length];
      this.starNoteIdx += 1;
      this.playBellNote(freq, now, 0.34, 0.12);
    }

    playCatchGift() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      this.playBellNote(659.25, now, 0.38, 0.13);
      this.playBellNote(987.77, now + 0.065, 0.48, 0.12);
    }

    playCatchSpecial() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const notes = [659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((n, i) => {
        this.playBellNote(n, now + i * 0.055, 0.52, 0.13);
      });
    }

    playMilestone() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const chord = [523.25, 659.25, 783.99, 987.77, 1174.66];
      chord.forEach((n, i) => {
        this.playBellNote(n, now + i * 0.05, 0.95, 0.11);
      });
    }

    playVictory() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const melody = [
        { f: 523.25, t: 0.0, d: 0.35 },
        { f: 659.25, t: 0.14, d: 0.35 },
        { f: 783.99, t: 0.28, d: 0.38 },
        { f: 1046.5, t: 0.44, d: 0.72 },
        { f: 880.0, t: 0.64, d: 0.42 },
        { f: 1046.5, t: 0.82, d: 1.1 }
      ];
      melody.forEach((m) => this.playBellNote(m.f, now + m.t, m.d, 0.13));
    }

    playUiChime() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      this.playBellNote(880.0, now, 0.32, 0.1);
      this.playBellNote(1174.66, now + 0.06, 0.38, 0.08);
    }

    playCelebrationBurst() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      notes.forEach((n, i) => {
        this.playBellNote(n, now + i * 0.055, 0.75, 0.11);
      });
    }
  }

  /* ==========================================================================
     DOM 參照與文案綁定（完全由 config.js 注入）
     ========================================================================== */
  const el = {
    appShell: document.getElementById("app-shell"),
    canvas: document.getElementById("game-canvas"),
    confettiCanvas: document.getElementById("confetti-canvas"),
    muteBtn: document.getElementById("mute-btn"),

    introScreen: document.getElementById("intro-screen"),
    introTitle: document.getElementById("intro-title"),
    introSubtitle: document.getElementById("intro-subtitle"),
    startBtn: document.getElementById("start-btn"),
    introHint: document.getElementById("intro-hint"),

    hud: document.getElementById("hud"),
    scoreValue: document.getElementById("score-value"),
    scoreTarget: document.getElementById("score-target"),
    scoreUnit: document.getElementById("score-unit"),
    starlightBanner: document.getElementById("starlight-banner"),
    progressBar: document.getElementById("progress-bar"),
    progressFill: document.getElementById("progress-fill"),
    milestone1: document.getElementById("milestone-1"),
    milestone2: document.getElementById("milestone-2"),
    milestone3: document.getElementById("milestone-3"),
    gameToast: document.getElementById("game-toast"),

    rewardScreen: document.getElementById("reward-screen"),
    rewardTitle: document.getElementById("reward-title"),
    rewardSubtitle: document.getElementById("reward-subtitle"),

    gift1Card: document.getElementById("gift1-card"),
    gift1Badge: document.getElementById("gift1-badge"),
    gift1Title: document.getElementById("gift1-title"),
    gift1TapHint: document.getElementById("gift1-tap-hint"),
    gift1BackTitle: document.getElementById("gift1-back-title"),
    gift1Content: document.getElementById("gift1-content"),
    gift1FlipBackHint: document.getElementById("gift1-flip-back-hint"),

    gift2Voucher: document.getElementById("gift2-voucher"),
    gift2Badge: document.getElementById("gift2-badge"),
    gift2Title: document.getElementById("gift2-title"),
    gift2VoucherName: document.getElementById("gift2-voucher-name"),
    gift2VoucherDesc: document.getElementById("gift2-voucher-desc"),
    gift2VoucherCode: document.getElementById("gift2-voucher-code"),
    gift2VoucherFooter: document.getElementById("gift2-voucher-footer"),
    voucherStampText: document.getElementById("voucher-stamp-text"),

    finalBadge: document.getElementById("final-badge"),
    envelopeBtn: document.getElementById("envelope-btn"),
    envelopeLabel: document.getElementById("envelope-label"),
    envelopeHint: document.getElementById("envelope-hint"),
    replayBtn: document.getElementById("replay-btn"),

    letterModal: document.getElementById("letter-modal"),
    letterBackdrop: document.getElementById("letter-backdrop"),
    closeLetterBtn: document.getElementById("close-letter-btn"),
    letterGreeting: document.getElementById("letter-greeting"),
    letterBody: document.getElementById("letter-body"),
    skipTypewriterBtn: document.getElementById("skip-typewriter-btn"),
    letterSignature: document.getElementById("letter-signature"),
    acceptLetterBtn: document.getElementById("accept-letter-btn"),
    afterClickMessage: document.getElementById("after-click-message")
  };

  function populateConfigContent() {
    document.title = UI.pageTitle || CFG.introTitle;

    el.introTitle.textContent = CFG.introTitle;
    el.introSubtitle.textContent = CFG.introSubtitle;
    el.startBtn.textContent = CFG.startButtonText;
    el.introHint.textContent = UI.introHint || "";

    el.scoreTarget.textContent = String(GP.targetScore);
    el.scoreUnit.textContent = UI.scoreUnit || "";
    el.starlightBanner.textContent = UI.starlightBanner || "";

    el.rewardTitle.textContent = UI.rewardTitle || CFG.introTitle;
    el.rewardSubtitle.textContent = UI.rewardSubtitle || "";

    el.gift1Badge.textContent = CFG.gift1.badge;
    el.gift1Title.textContent = CFG.gift1.title;
    el.gift1TapHint.textContent = UI.gift1TapHint || "";
    el.gift1BackTitle.textContent = CFG.gift1.title;
    el.gift1Content.textContent = CFG.gift1.content;
    el.gift1FlipBackHint.textContent = UI.gift1FlipBackHint || "";

    el.gift2Badge.textContent = CFG.gift2.badge;
    el.gift2Title.textContent = CFG.gift2.title;
    el.gift2VoucherName.textContent = CFG.gift2.voucherName;
    el.gift2VoucherDesc.textContent = CFG.gift2.voucherDesc;
    el.gift2VoucherCode.textContent = CFG.gift2.voucherCode;
    el.gift2VoucherFooter.textContent = CFG.gift2.voucherFooter;
    el.voucherStampText.textContent = UI.gift2StampedLabel || "";

    el.finalBadge.textContent = UI.finalBadge || "";
    el.envelopeLabel.textContent = CFG.finalLetter.envelopeLabel;
    el.envelopeHint.textContent = UI.envelopeHint || "";
    el.replayBtn.textContent = UI.replayButtonText || "";

    el.letterGreeting.textContent = CFG.finalLetter.greeting;
    el.letterSignature.textContent = CFG.finalLetter.signature;
    el.skipTypewriterBtn.textContent = UI.skipTypewriterText || "";
    el.acceptLetterBtn.textContent = CFG.finalLetter.actionButtonText;
    el.afterClickMessage.textContent = CFG.finalLetter.afterClickMessage;
  }

  /* ==========================================================================
     遊戲狀態與 Canvas 初始化
     ========================================================================== */
  const sound = new SoundEngine();
  const ctx = el.canvas.getContext("2d");
  const confettiCtx = el.confettiCanvas.getContext("2d");

  const state = {
    mode: "intro", // 'intro' | 'playing' | 'celebrating' | 'reward'
    width: 375,
    height: 812,
    dpr: 1,
    time: 0,
    playElapsed: 0,

    score: 0,
    milestone1Reached: false,
    milestone2Reached: false,
    milestone3Reached: false,

    snowLevel: 0.25, // Intro 飄微雪；遊戲開始後 0-29 柔和微雪，30 分明顯飄雪
    targetSnowLevel: 0.25,
    treeLightsOpacity: 0,
    targetTreeLights: 0,
    starlightGlow: 0,
    targetStarlightGlow: 0,

    spawnTimer: 0,
    lastSpawnX: 0.5,
    specialCountInPhase2: 0,
    celebrateTimer: 0,
    fireworkCooldown: 0,

    player: {
      x: 187.5,
      targetX: 187.5,
      y: 690,
      vx: 0,
      radius: 34,
      catchFlash: 0
    },

    keys: {
      left: false,
      right: false
    },

    bgStars: [],
    snowflakes: [],
    items: [],
    particles: [],
    floatingTexts: [],
    confettiParticles: []
  };

  let toastTimeout = null;
  let typewriterTimer = null;
  let isTyping = false;

  function resizeCanvases() {
    const rect = el.appShell.getBoundingClientRect();
    state.width = Math.max(300, rect.width);
    state.height = Math.max(500, rect.height);
    state.dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    [el.canvas, el.confettiCanvas].forEach((c) => {
      c.width = Math.round(state.width * state.dpr);
      c.height = Math.round(state.height * state.dpr);
    });

    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    confettiCtx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    state.player.y = state.height * 0.855;
    state.player.x = clamp(state.player.x, 42, state.width - 42);
    state.player.targetX = clamp(state.player.targetX, 42, state.width - 42);

    if (state.bgStars.length === 0) {
      initBackgroundStars();
      initSnowflakes();
    }
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function initBackgroundStars() {
    state.bgStars = [];
    for (let i = 0; i < 46; i++) {
      state.bgStars.push({
        x: Math.random(),
        y: rand(0.03, 0.56),
        r: rand(0.7, 2.0),
        phase: rand(0, Math.PI * 2),
        speed: rand(1.1, 2.8)
      });
    }
  }

  function initSnowflakes() {
    state.snowflakes = [];
    for (let i = 0; i < 72; i++) {
      const depth = rand(0.35, 1);
      state.snowflakes.push({
        x: rand(0, state.width),
        y: rand(0, state.height),
        r: depth * 2.6 + 0.7,
        speedY: depth * 46 + 18,
        driftPhase: rand(0, Math.PI * 2),
        driftAmp: depth * 18 + 6,
        alpha: depth * 0.65 + 0.2
      });
    }
  }

  /* ==========================================================================
     HUD 與 Toast 控制
     ========================================================================== */
  function showToast(text, duration = 2600) {
    if (!text) return;
    el.gameToast.textContent = text;
    el.gameToast.classList.add("is-showing");
    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      el.gameToast.classList.remove("is-showing");
    }, duration);
  }

  function updateHud() {
    const pct = clamp((state.score / GP.targetScore) * 100, 0, 100);
    el.scoreValue.textContent = String(state.score);
    el.progressFill.style.width = `${pct}%`;
    el.progressBar.setAttribute("aria-valuenow", String(state.score));

    el.milestone1.classList.toggle("is-unlocked", state.milestone1Reached);
    el.milestone2.classList.toggle("is-unlocked", state.milestone2Reached);
    el.milestone3.classList.toggle("is-unlocked", state.milestone3Reached);
    el.starlightBanner.classList.toggle("is-active", state.milestone2Reached && state.mode === "playing");
  }

  /* ==========================================================================
     遊戲流程：開始、加分、階段解鎖、通關過場
     ========================================================================== */
  function startGame() {
    sound.unlock();
    sound.playUiChime();

    state.mode = "playing";
    state.score = 0;
    state.playElapsed = 0;
    state.milestone1Reached = false;
    state.milestone2Reached = false;
    state.milestone3Reached = false;

    state.targetSnowLevel = 0.08;
    state.targetTreeLights = 0;
    state.targetStarlightGlow = 0;

    state.items = [];
    state.particles = [];
    state.floatingTexts = [];
    state.spawnTimer = 0.25;
    state.lastSpawnX = 0.5;
    state.specialCountInPhase2 = 0;

    state.player.x = state.width * 0.5;
    state.player.targetX = state.width * 0.5;
    state.player.vx = 0;
    state.player.catchFlash = 0;

    el.introScreen.classList.remove("is-active");
    el.introScreen.setAttribute("aria-hidden", "true");
    el.introScreen.hidden = true;

    el.rewardScreen.classList.remove("is-active");
    el.rewardScreen.setAttribute("aria-hidden", "true");
    el.rewardScreen.hidden = true;

    el.hud.hidden = false;
    el.hud.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
      el.hud.classList.add("is-visible");
    });

    closeLetterModal(true);
    resetRewardInteractions();

    updateHud();
  }

  function resetRewardInteractions() {
    el.gift1Card.classList.remove("is-flipped");
    el.gift1Card.setAttribute("aria-pressed", "false");
    el.gift2Voucher.classList.remove("is-stamped");
    el.gift2Voucher.setAttribute("aria-pressed", "false");
    el.envelopeBtn.classList.remove("is-opening");
    el.afterClickMessage.classList.remove("is-visible");
  }

  function addScore(points, item) {
    if (state.mode !== "playing") return;

    state.score = Math.min(GP.targetScore, state.score + points);
    state.player.catchFlash = 1;

    if (item.type === "special") {
      sound.playCatchSpecial();
      spawnBurst(item.x, item.y, "#FFD166", 24, true);
      spawnFloatingText(item.x, item.y - 14, CFG.specialItemFloatText, "#FFE29A", 16);
    } else if (item.type === "gift") {
      sound.playCatchGift();
      spawnBurst(item.x, item.y, "#E63946", 14, false);
      spawnBurst(item.x, item.y, "#FFD166", 8, false);
      spawnFloatingText(item.x, item.y - 12, `+${points}`, "#FFD166", 18);
    } else {
      sound.playCatchStar();
      spawnBurst(item.x, item.y, "#FFD166", 10, false);
      spawnFloatingText(item.x, item.y - 10, `+${points}`, "#FFF4D4", 16);
    }

    // 里程碑 1（30 分）：柔和飄雪 + 不中斷提示
    if (!state.milestone1Reached && state.score >= GP.milestone1Score) {
      state.milestone1Reached = true;
      state.targetSnowLevel = 1.0;
      sound.playMilestone();
      showToast(CFG.milestone30Toast, 2800);
      spawnBurst(state.width * 0.5, state.height * 0.28, "#F8FAFC", 18, true);
    }

    // 里程碑 2（65 分）：聖誕樹點亮彩燈 + 星光加倍時刻
    if (!state.milestone2Reached && state.score >= GP.milestone2Score) {
      state.milestone2Reached = true;
      state.targetTreeLights = 1.0;
      state.targetStarlightGlow = 1.0;
      sound.playMilestone();
      showToast(CFG.milestone65Toast, 2800);
      spawnBurst(state.width * 0.5, state.height * 0.42, "#FFD166", 24, true);
    }

    // 里程碑 3（100 分）：1.5 秒金色雪花煙火過場
    if (!state.milestone3Reached && state.score >= GP.targetScore) {
      state.milestone3Reached = true;
      state.mode = "celebrating";
      state.celebrateTimer = 1.55;
      state.fireworkCooldown = 0;
      state.items = [];
      sound.playVictory();
      showToast(UI.milestone100Toast || "", 1500);
      spawnFirework(state.width * 0.5, state.height * 0.34);
    }

    updateHud();
  }

  function enterRewardStage() {
    state.mode = "reward";
    state.items = [];
    state.targetSnowLevel = 0.65;
    state.targetTreeLights = 1.0;
    state.targetStarlightGlow = 0.4;
    el.hud.classList.remove("is-visible");
    el.hud.setAttribute("aria-hidden", "true");
    el.hud.hidden = true;
    el.starlightBanner.classList.remove("is-active");
    el.rewardScreen.hidden = false;
    el.rewardScreen.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
      el.rewardScreen.classList.add("is-active");
    });
  }

  /* ==========================================================================
     掉落物件生成與節奏調校（穩定 25～30 秒通關）
     ========================================================================== */
  function spawnFallingItem() {
    const pad = 38;
    const usableW = state.width - pad * 2;
    const hScale = state.height / 812;

    // 讓相鄰掉落物件水平距離不會太極端，單手操作流暢順手
    const maxStep = state.milestone2Reached ? 0.52 : 0.42;
    let normX = state.lastSpawnX + rand(-maxStep, maxStep);
    if (normX < 0.08 || normX > 0.92) {
      normX = rand(0.12, 0.88);
    }
    state.lastSpawnX = normX;
    const x = pad + normX * usableW;

    let type = "star";
    let points = GP.starScore;
    let speedY = rand(162, 196) * hScale;
    let radius = 20;

    if (!state.milestone1Reached) {
      // 階段一（0 → 30 分）：暖身期
      const r = Math.random();
      if (r < 0.28) {
        type = "gift";
        points = GP.giftScore;
        speedY = rand(170, 204) * hScale;
        radius = 22;
      }
    } else if (!state.milestone2Reached) {
      // 階段二（30 → 65 分）：升溫期，加入專屬高分道具
      const forceSpecial = state.specialCountInPhase2 === 0 && state.score >= GP.milestone1Score + 10;
      const r = Math.random();
      if (forceSpecial || r < 0.2) {
        type = "special";
        points = GP.specialScore;
        speedY = rand(182, 214) * hScale;
        radius = 24;
        state.specialCountInPhase2 += 1;
      } else if (r < 0.52) {
        type = "gift";
        points = GP.giftScore;
        speedY = rand(184, 218) * hScale;
        radius = 22;
      } else {
        type = "star";
        points = GP.starScore;
        speedY = rand(178, 210) * hScale;
      }
    } else {
      // 階段三（65 → 100 分）：星光加倍保底期，大量發光星星爽快收割
      const r = Math.random();
      if (r < 0.11) {
        type = "special";
        points = GP.specialScore;
        speedY = rand(215, 255) * hScale;
        radius = 24;
      } else if (r < 0.26) {
        type = "gift";
        points = GP.giftScore;
        speedY = rand(218, 258) * hScale;
        radius = 22;
      } else {
        type = "star";
        points = GP.starScore;
        speedY = rand(208, 250) * hScale;
        radius = 21;
      }
    }

    state.items.push({
      type,
      points,
      x,
      y: -30,
      speedY,
      radius,
      wobblePhase: rand(0, Math.PI * 2),
      wobbleAmp: type === "star" ? rand(10, 22) : rand(4, 10),
      rotation: rand(-0.2, 0.2),
      rotSpeed: rand(-1.2, 1.2),
      baseX: x
    });
  }

  function getNextSpawnInterval() {
    // 輕微保底機制：若超過 25 秒仍未通關，微幅加快生成節奏確保 25–30 秒內順暢通關
    const assist = state.playElapsed > 25 ? 0.68 : 1.0;

    if (!state.milestone1Reached) {
      return rand(1.38, 1.62) * assist;
    }
    if (!state.milestone2Reached) {
      return rand(1.32, 1.58) * assist;
    }
    // 星光加倍時刻：密集星雨，最後 8–10 秒爽快收割
    return rand(0.56, 0.72) * assist;
  }

  /* ==========================================================================
     粒子與浮動文字系統
     ========================================================================== */
  function spawnBurst(x, y, color, count, withSnowflakes = false) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + rand(-0.25, 0.25);
      const speed = rand(55, 195);
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - rand(20, 60),
        size: rand(2.2, 5.2),
        color,
        alpha: 1,
        life: rand(0.45, 0.85),
        maxLife: 0.85,
        kind: withSnowflakes && i % 3 === 0 ? "spark" : "dot"
      });
    }
  }

  function spawnFirework(x, y) {
    const palette = ["#FFD166", "#FFF5D6", "#E63946", "#F8FAFC"];
    for (let i = 0; i < 36; i++) {
      const angle = (Math.PI * 2 * i) / 36 + rand(-0.15, 0.15);
      const speed = rand(70, 240);
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: rand(2.4, 5.5),
        color: palette[i % palette.length],
        alpha: 1,
        life: rand(0.75, 1.25),
        maxLife: 1.25,
        kind: i % 4 === 0 ? "spark" : "dot"
      });
    }
  }

  function spawnFloatingText(x, y, text, color, fontSize = 16) {
    state.floatingTexts.push({
      x: clamp(x, 66, state.width - 66),
      y,
      text,
      color,
      fontSize,
      life: 0.95,
      maxLife: 0.95
    });
  }

  /* ==========================================================================
     滿屏雪花與愛心彩蛋特效（點擊信件結尾按鈕）
     ========================================================================== */
  function triggerLoveSnowBurst() {
    sound.unlock();
    sound.playCelebrationBurst();

    const glyphs = ["❄️", "❤️", "✨", "💛", "❄️", "💖"];
    for (let i = 0; i < 58; i++) {
      const fromCenter = i < 24;
      state.confettiParticles.push({
        x: fromCenter ? state.width * 0.5 + rand(-40, 40) : rand(16, state.width - 16),
        y: fromCenter ? state.height * 0.72 + rand(-20, 20) : rand(-60, state.height * 0.2),
        vx: fromCenter ? rand(-165, 165) : rand(-35, 35),
        vy: fromCenter ? rand(-340, -140) : rand(45, 120),
        gravity: fromCenter ? 320 : 48,
        size: rand(15, 26),
        glyph: glyphs[i % glyphs.length],
        rotation: rand(-0.4, 0.4),
        rotSpeed: rand(-2.2, 2.2),
        alpha: 1,
        life: rand(1.9, 3.2),
        maxLife: 3.2
      });
    }
  }

  /* ==========================================================================
     Canvas 更新循環
     ========================================================================== */
  function update(dt) {
    state.time += dt;

    // 平滑過渡大氣環境數值
    state.snowLevel += (state.targetSnowLevel - state.snowLevel) * Math.min(1, dt * 2.2);
    state.treeLightsOpacity += (state.targetTreeLights - state.treeLightsOpacity) * Math.min(1, dt * 2.0);
    state.starlightGlow += (state.targetStarlightGlow - state.starlightGlow) * Math.min(1, dt * 2.0);

    // 更新雪花飄落
    const activeSnowCount = Math.floor(state.snowflakes.length * clamp(state.snowLevel, 0, 1));
    for (let i = 0; i < activeSnowCount; i++) {
      const s = state.snowflakes[i];
      s.y += s.speedY * dt;
      s.x += Math.sin(state.time * 1.1 + s.driftPhase) * s.driftAmp * dt;
      if (s.y > state.height + 10) {
        s.y = -10;
        s.x = rand(0, state.width);
      }
      if (s.x < -10) s.x = state.width + 10;
      if (s.x > state.width + 10) s.x = -10;
    }

    // 遊戲進行中邏輯
    if (state.mode === "playing") {
      state.playElapsed += dt;

      // 鍵盤左右移動支援
      const keySpeed = state.width * 1.15;
      if (state.keys.left) state.player.targetX -= keySpeed * dt;
      if (state.keys.right) state.player.targetX += keySpeed * dt;
      state.player.targetX = clamp(state.player.targetX, 36, state.width - 36);

      // 主角平滑跟隨
      const prevX = state.player.x;
      state.player.x += (state.player.targetX - state.player.x) * Math.min(1, dt * 18);
      state.player.vx = (state.player.x - prevX) / Math.max(dt, 0.001);
      state.player.catchFlash = Math.max(0, state.player.catchFlash - dt * 3.8);

      // 掉落物生成
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        spawnFallingItem();
        state.spawnTimer = getNextSpawnInterval();
      }

      // 更新掉落物與碰撞檢測
      const catchRadiusX = state.player.radius + 20;
      const catchRadiusY = state.player.radius + 16;

      for (let i = state.items.length - 1; i >= 0; i--) {
        const item = state.items[i];
        item.y += item.speedY * dt;
        item.x = clamp(
          item.baseX + Math.sin(state.time * 2.4 + item.wobblePhase) * item.wobbleAmp,
          24,
          state.width - 24
        );
        item.rotation += item.rotSpeed * dt;

        const dx = Math.abs(item.x - state.player.x);
        const dy = Math.abs(item.y - state.player.y);
        if (dx < catchRadiusX + item.radius * 0.45 && dy < catchRadiusY + item.radius * 0.45) {
          state.items.splice(i, 1);
          addScore(item.points, item);
          if (state.mode !== "playing") break;
          continue;
        }

        if (item.y > state.height + 44) {
          state.items.splice(i, 1);
        }
      }
    }

    // 100 分煙火慶祝過場
    if (state.mode === "celebrating") {
      state.celebrateTimer -= dt;
      state.fireworkCooldown -= dt;
      if (state.fireworkCooldown <= 0 && state.celebrateTimer > 0.25) {
        spawnFirework(rand(state.width * 0.2, state.width * 0.8), rand(state.height * 0.2, state.height * 0.52));
        state.fireworkCooldown = 0.36;
      }
      if (state.celebrateTimer <= 0) {
        enterRewardStage();
      }
    }

    // 更新爆炸粒子
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      p.vy += 170 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha = clamp(p.life / p.maxLife, 0, 1);
    }

    // 更新浮動加分文字
    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        state.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y -= 48 * dt;
    }

    // 更新結尾滿屏愛心雪花
    for (let i = state.confettiParticles.length - 1; i >= 0; i--) {
      const c = state.confettiParticles[i];
      c.life -= dt;
      if (c.life <= 0) {
        state.confettiParticles.splice(i, 1);
        continue;
      }
      c.vy += c.gravity * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rotation += c.rotSpeed * dt;
      c.alpha = clamp(c.life / 0.7, 0, 1);
    }
  }

  /* ==========================================================================
     Canvas 繪製函式
     ========================================================================== */
  function drawBackground() {
    const w = state.width;
    const h = state.height;

    // 深邃冬夜天空漸層
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, "#0B1026");
    skyGrad.addColorStop(0.58, "#13203E");
    skyGrad.addColorStop(1, "#1B2A4A");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // 65 分星光加倍時刻：上方柔和金光氛圍
    if (state.starlightGlow > 0.01) {
      const glow = ctx.createRadialGradient(w * 0.5, h * 0.14, 10, w * 0.5, h * 0.14, w * 0.9);
      glow.addColorStop(0, `rgba(255, 209, 102, ${0.22 * state.starlightGlow})`);
      glow.addColorStop(0.55, `rgba(255, 209, 102, ${0.06 * state.starlightGlow})`);
      glow.addColorStop(1, "rgba(255, 209, 102, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
    }

    // 閃爍夜空微星
    for (const st of state.bgStars) {
      const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(state.time * st.speed + st.phase));
      ctx.fillStyle = `rgba(255, 245, 214, ${twinkle * 0.78})`;
      ctx.beginPath();
      ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 遠景雪坡與聖誕樹剪影
    drawWinterHillsAndTrees(w, h);
  }

  function drawWinterHillsAndTrees(w, h) {
    // 遠處柔和雪丘
    ctx.fillStyle = "rgba(15, 26, 52, 0.9)";
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.87);
    ctx.quadraticCurveTo(w * 0.28, h * 0.81, w * 0.56, h * 0.86);
    ctx.quadraticCurveTo(w * 0.82, h * 0.91, w, h * 0.84);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // 左側小剪影松樹
    drawSilhouetteTree(w * 0.14, h * 0.88, 52, 92, false);
    // 右側小剪影松樹
    drawSilhouetteTree(w * 0.87, h * 0.87, 46, 84, false);
    // 中央偏右主聖誕樹（65 分時亮起彩燈！）
    drawSilhouetteTree(w * 0.5, h * 0.88, 92, 168, true);

    // 近景微光雪地
    const snowHill = ctx.createLinearGradient(0, h * 0.9, 0, h);
    snowHill.addColorStop(0, "rgba(24, 38, 68, 0.72)");
    snowHill.addColorStop(1, "rgba(12, 20, 42, 0.96)");
    ctx.fillStyle = snowHill;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.92);
    ctx.quadraticCurveTo(w * 0.5, h * 0.88, w, h * 0.93);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

  function drawSilhouetteTree(cx, baseY, treeW, treeH, isHero) {
    ctx.save();
    ctx.fillStyle = isHero ? "rgba(13, 27, 46, 0.94)" : "rgba(11, 21, 42, 0.82)";

    // 三層松樹枝葉
    const layers = [
      { yTop: baseY - treeH, yBot: baseY - treeH * 0.52, halfW: treeW * 0.34 },
      { yTop: baseY - treeH * 0.72, yBot: baseY - treeH * 0.26, halfW: treeW * 0.48 },
      { yTop: baseY - treeH * 0.44, yBot: baseY, halfW: treeW * 0.62 }
    ];

    for (const l of layers) {
      ctx.beginPath();
      ctx.moveTo(cx, l.yTop);
      ctx.lineTo(cx - l.halfW, l.yBot);
      ctx.lineTo(cx + l.halfW, l.yBot);
      ctx.closePath();
      ctx.fill();
    }

    // 主聖誕樹彩燈（65 分後亮起）
    if (isHero && state.treeLightsOpacity > 0.01) {
      const op = state.treeLightsOpacity;

      // 樹頂暖金大星
      const topY = baseY - treeH - 3;
      const topGlow = ctx.createRadialGradient(cx, topY, 2, cx, topY, 26);
      topGlow.addColorStop(0, `rgba(255, 226, 154, ${0.95 * op})`);
      topGlow.addColorStop(0.5, `rgba(255, 209, 102, ${0.35 * op})`);
      topGlow.addColorStop(1, "rgba(255, 209, 102, 0)");
      ctx.fillStyle = topGlow;
      ctx.beginPath();
      ctx.arc(cx, topY, 26, 0, Math.PI * 2);
      ctx.fill();

      drawFourPointStar(cx, topY, 9, `rgba(255, 232, 165, ${op})`);

      // 樹身彩燈泡
      const bulbs = [
        { dx: -10, dy: 0.78, color: "#FFD166", phase: 0.2 },
        { dx: 12, dy: 0.72, color: "#E63946", phase: 1.4 },
        { dx: -22, dy: 0.56, color: "#F8FAFC", phase: 2.3 },
        { dx: 2, dy: 0.52, color: "#FFD166", phase: 3.1 },
        { dx: 24, dy: 0.48, color: "#52B788", phase: 0.9 },
        { dx: -30, dy: 0.31, color: "#E63946", phase: 1.8 },
        { dx: -8, dy: 0.27, color: "#FFD166", phase: 4.0 },
        { dx: 15, dy: 0.24, color: "#F8FAFC", phase: 2.8 },
        { dx: 33, dy: 0.18, color: "#FFD166", phase: 0.5 },
        { dx: -18, dy: 0.12, color: "#52B788", phase: 3.6 },
        { dx: 6, dy: 0.1, color: "#E63946", phase: 1.1 }
      ];

      for (const b of bulbs) {
        const bx = cx + b.dx;
        const by = baseY - treeH * b.dy;
        const pulse = 0.58 + 0.42 * Math.sin(state.time * 3.8 + b.phase);

        ctx.globalAlpha = op * pulse;
        ctx.fillStyle = b.color;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(bx, by, 3.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  function drawSnowflakes() {
    const activeCount = Math.floor(state.snowflakes.length * clamp(state.snowLevel, 0, 1));
    if (activeCount <= 0) return;

    ctx.save();
    for (let i = 0; i < activeCount; i++) {
      const s = state.snowflakes[i];
      ctx.fillStyle = `rgba(248, 250, 252, ${s.alpha})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFourPointStar(cx, cy, r, fillStyle) {
    ctx.save();
    ctx.fillStyle = fillStyle;
    ctx.beginPath();
    const inner = r * 0.34;
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : inner;
      const px = cx + Math.cos(angle) * rad;
      const py = cy + Math.sin(angle) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawFallingItems() {
    for (const item of state.items) {
      ctx.save();
      ctx.translate(item.x, item.y);

      if (item.type === "star") {
        // 發光星星 (+5)
        const pulse = 1 + 0.08 * Math.sin(state.time * 6 + item.wobblePhase);
        const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 24 * pulse);
        glow.addColorStop(0, "rgba(255, 240, 190, 0.82)");
        glow.addColorStop(0.5, "rgba(255, 209, 102, 0.28)");
        glow.addColorStop(1, "rgba(255, 209, 102, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 24 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(item.rotation * 0.45);
        drawFourPointStar(0, 0, 13 * pulse, "#FFD166");
        drawFourPointStar(0, 0, 6.5 * pulse, "#FFFDF5");
      } else if (item.type === "gift") {
        // 精緻向量聖誕禮物盒 (+10)
        const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 28);
        glow.addColorStop(0, "rgba(230, 57, 70, 0.35)");
        glow.addColorStop(1, "rgba(230, 57, 70, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(Math.sin(state.time * 3 + item.wobblePhase) * 0.14);

        const s = 15;
        // 盒身
        ctx.fillStyle = "#E63946";
        roundRectPath(ctx, -s, -s + 3, s * 2, s * 2 - 3, 4);
        ctx.fill();

        // 盒蓋
        ctx.fillStyle = "#F04E5A";
        roundRectPath(ctx, -s - 2, -s - 1, s * 2 + 4, 8, 3);
        ctx.fill();

        // 金色緞帶
        ctx.fillStyle = "#FFD166";
        ctx.fillRect(-3, -s - 1, 6, s * 2 + 1);
        ctx.fillRect(-s, 1, s * 2, 5);

        // 緞帶蝴蝶結
        ctx.strokeStyle = "#FFD166";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(-5, -s - 3, 5, 3, -0.35, 0, Math.PI * 2);
        ctx.ellipse(5, -s - 3, 5, 3, 0.35, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // 專屬隱藏高分道具 (+15)
        const pulse = 1 + 0.1 * Math.sin(state.time * 7);
        const halo = ctx.createRadialGradient(0, 0, 6, 0, 0, 34 * pulse);
        halo.addColorStop(0, "rgba(255, 226, 154, 0.72)");
        halo.addColorStop(0.55, "rgba(255, 209, 102, 0.24)");
        halo.addColorStop(1, "rgba(255, 209, 102, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, 34 * pulse, 0, Math.PI * 2);
        ctx.fill();

        // 發光金環
        ctx.strokeStyle = "rgba(255, 226, 154, 0.85)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, 21 * pulse, 0, Math.PI * 2);
        ctx.stroke();

        // Emoji 道具
        ctx.font = "28px 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(CFG.specialItemIcon || "☕", 0, 2);
      }

      ctx.restore();
    }
  }

  function roundRectPath(context, x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawPlayer() {
    if (state.mode !== "playing" && state.mode !== "celebrating") return;

    const p = state.player;
    const tilt = clamp(p.vx * 0.00055, -0.22, 0.22);
    const flash = p.catchFlash;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(tilt);

    // 底部暖金光暈
    const auraR = 42 + flash * 14;
    const aura = ctx.createRadialGradient(0, 4, 6, 0, 4, auraR);
    aura.addColorStop(0, `rgba(255, 209, 102, ${0.42 + flash * 0.38})`);
    aura.addColorStop(0.6, `rgba(255, 209, 102, ${0.12 + flash * 0.14})`);
    aura.addColorStop(1, "rgba(255, 209, 102, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 4, auraR, 0, Math.PI * 2);
    ctx.fill();

    // 柔和承接光弧
    ctx.strokeStyle = `rgba(255, 226, 154, ${0.38 + flash * 0.5})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 14, 32, 9, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 主角圖示（從 config.js 讀取）
    const scale = 1 + flash * 0.14;
    ctx.scale(scale, scale);
    ctx.font = "40px 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(CFG.playerIcon || "🛷", 0, 0);

    ctx.restore();
  }

  function drawParticles() {
    ctx.save();
    for (const p of state.particles) {
      ctx.globalAlpha = p.alpha;
      if (p.kind === "spark") {
        drawFourPointStar(p.x, p.y, p.size * 1.4, p.color);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawFloatingTexts() {
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const ft of state.floatingTexts) {
      const alpha = clamp(ft.life / ft.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${ft.fontSize}px "PingFang TC", "Noto Sans TC", sans-serif`;
      ctx.fillStyle = "rgba(11, 16, 38, 0.65)";
      ctx.fillText(ft.text, ft.x, ft.y + 1.5);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawConfetti() {
    confettiCtx.clearRect(0, 0, state.width, state.height);
    if (state.confettiParticles.length === 0) return;

    confettiCtx.save();
    confettiCtx.textAlign = "center";
    confettiCtx.textBaseline = "middle";
    for (const c of state.confettiParticles) {
      confettiCtx.save();
      confettiCtx.globalAlpha = c.alpha;
      confettiCtx.translate(c.x, c.y);
      confettiCtx.rotate(c.rotation);
      confettiCtx.font = `${c.size}px 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif`;
      confettiCtx.fillText(c.glyph, 0, 0);
      confettiCtx.restore();
    }
    confettiCtx.restore();
  }

  function render() {
    drawBackground();
    drawSnowflakes();
    drawFallingItems();
    drawPlayer();
    drawParticles();
    drawFloatingTexts();
    drawConfetti();
  }

  /* ==========================================================================
     主動畫循環
     ========================================================================== */
  let lastFrameTime = performance.now();

  function tick(now) {
    const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
    lastFrameTime = now;
    update(dt);
    render();
    requestAnimationFrame(tick);
  }

  /* ==========================================================================
     輸入控制：單指滑動 / 滑鼠移動 / 方向鍵
     ========================================================================== */
  function setTargetFromClientX(clientX) {
    const rect = el.canvas.getBoundingClientRect();
    const relX = clientX - rect.left;
    state.player.targetX = clamp(relX, 36, state.width - 36);
  }

  el.canvas.addEventListener(
    "touchstart",
    (e) => {
      if (state.mode !== "playing") return;
      e.preventDefault();
      if (e.touches.length > 0) {
        setTargetFromClientX(e.touches[0].clientX);
      }
    },
    { passive: false }
  );

  el.canvas.addEventListener(
    "touchmove",
    (e) => {
      if (state.mode !== "playing") return;
      e.preventDefault();
      if (e.touches.length > 0) {
        setTargetFromClientX(e.touches[0].clientX);
      }
    },
    { passive: false }
  );

  el.canvas.addEventListener("touchcancel", () => {
    state.keys.left = false;
    state.keys.right = false;
  });

  window.addEventListener("blur", () => {
    state.keys.left = false;
    state.keys.right = false;
  });

  el.canvas.addEventListener("mousemove", (e) => {
    if (state.mode !== "playing") return;
    setTargetFromClientX(e.clientX);
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      state.keys.left = true;
    } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      state.keys.right = true;
    } else if (e.key === "Escape" && el.letterModal.classList.contains("is-open")) {
      closeLetterModal();
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      state.keys.left = false;
    } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      state.keys.right = false;
    }
  });

  /* ==========================================================================
     階段三：禮物互動與打字機聖誕信
     ========================================================================== */
  function toggleGift1Flip() {
    sound.unlock();
    sound.playUiChime();
    const flipped = el.gift1Card.classList.toggle("is-flipped");
    el.gift1Card.setAttribute("aria-pressed", String(flipped));
  }

  function toggleGift2Stamp() {
    sound.unlock();
    sound.playUiChime();
    const stamped = el.gift2Voucher.classList.toggle("is-stamped");
    el.gift2Voucher.setAttribute("aria-pressed", String(stamped));
  }

  function openEnvelopeAndLetter() {
    sound.unlock();
    sound.playUiChime();
    el.envelopeBtn.classList.add("is-opening");

    setTimeout(() => {
      el.letterModal.hidden = false;
      el.letterModal.setAttribute("aria-hidden", "false");
      requestAnimationFrame(() => {
        el.letterModal.classList.add("is-open");
      });
      startTypewriter();
    }, 340);
  }

  function closeLetterModal(immediate = false) {
    stopTypewriter();
    el.letterModal.classList.remove("is-open");
    el.letterModal.setAttribute("aria-hidden", "true");
    if (immediate) {
      el.letterModal.hidden = true;
      el.envelopeBtn.classList.remove("is-opening");
    } else {
      setTimeout(() => {
        if (!el.letterModal.classList.contains("is-open")) {
          el.letterModal.hidden = true;
        }
        el.envelopeBtn.classList.remove("is-opening");
      }, 320);
    }
  }

  function stopTypewriter() {
    if (typewriterTimer) {
      clearTimeout(typewriterTimer);
      typewriterTimer = null;
    }
    isTyping = false;
  }

  function renderFullLetter() {
    stopTypewriter();
    el.letterBody.innerHTML = "";
    CFG.finalLetter.paragraphs.forEach((text) => {
      const p = document.createElement("p");
      p.textContent = text;
      el.letterBody.appendChild(p);
    });
    el.skipTypewriterBtn.classList.add("is-hidden");
    el.letterSignature.classList.add("is-visible");
  }

  function startTypewriter() {
    stopTypewriter();
    isTyping = true;
    el.letterBody.innerHTML = "";
    el.letterSignature.classList.remove("is-visible");
    el.skipTypewriterBtn.classList.remove("is-hidden");

    const paragraphs = CFG.finalLetter.paragraphs || [];
    let pIdx = 0;
    let charIdx = 0;

    let currentP = document.createElement("p");
    const cursor = document.createElement("span");
    cursor.className = "typewriter-cursor";
    el.letterBody.appendChild(currentP);
    currentP.appendChild(cursor);

    function step() {
      if (!isTyping) return;
      if (pIdx >= paragraphs.length) {
        cursor.remove();
        isTyping = false;
        el.skipTypewriterBtn.classList.add("is-hidden");
        el.letterSignature.classList.add("is-visible");
        return;
      }

      const fullText = paragraphs[pIdx];
      if (charIdx < fullText.length) {
        const nextChar = fullText.charAt(charIdx);
        cursor.before(document.createTextNode(nextChar));
        charIdx += 1;
        const delay = /[，。！？、：]/.test(nextChar) ? 95 : 34;
        typewriterTimer = setTimeout(step, delay);
      } else {
        pIdx += 1;
        charIdx = 0;
        if (pIdx < paragraphs.length) {
          currentP = document.createElement("p");
          el.letterBody.appendChild(currentP);
          currentP.appendChild(cursor);
          typewriterTimer = setTimeout(step, 240);
        } else {
          typewriterTimer = setTimeout(step, 160);
        }
      }
    }

    typewriterTimer = setTimeout(step, 220);
  }

  /* ==========================================================================
     事件綁定
     ========================================================================== */
  el.startBtn.addEventListener("click", startGame);
  el.replayBtn.addEventListener("click", startGame);

  el.muteBtn.addEventListener("click", () => {
    sound.unlock();
    const muted = sound.toggleMute();
    el.muteBtn.classList.toggle("is-muted", muted);
    el.muteBtn.setAttribute("aria-pressed", String(muted));
    el.muteBtn.setAttribute("aria-label", muted ? (UI.soundOnAria || "開啟音效") : (UI.soundOffAria || "靜音"));
  });

  el.gift1Card.addEventListener("click", toggleGift1Flip);
  el.gift1Card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleGift1Flip();
    }
  });

  el.gift2Voucher.addEventListener("click", toggleGift2Stamp);
  el.gift2Voucher.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleGift2Stamp();
    }
  });

  el.envelopeBtn.addEventListener("click", openEnvelopeAndLetter);
  el.closeLetterBtn.addEventListener("click", () => closeLetterModal());
  el.letterBackdrop.addEventListener("click", () => closeLetterModal());

  el.skipTypewriterBtn.addEventListener("click", renderFullLetter);
  el.letterBody.addEventListener("click", () => {
    if (isTyping) renderFullLetter();
  });

  el.acceptLetterBtn.addEventListener("click", () => {
    if (isTyping) renderFullLetter();
    triggerLoveSnowBurst();
    el.afterClickMessage.classList.add("is-visible");
  });

  window.addEventListener("resize", resizeCanvases);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", resizeCanvases);
  }

  /* ==========================================================================
     啟動
     ========================================================================== */
  populateConfigContent();
  resizeCanvases();
  requestAnimationFrame(tick);
})();
