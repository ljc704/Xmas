/**
 * 聖誕節 30 秒滑動接禮物互動網頁 — 遊戲主程式
 * 包含：純向量高解析度 Canvas 繪製（零 Emoji）、豐盛聖誕樹與燈串點燈、
 * 觸控/滑鼠/鍵盤控制、Web Audio 合成音效、禮物依序呈現、
 * 專屬兌換券截圖彈窗與俐落快速的收下慶祝特效。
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
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!this.ctx) {
          this.ctx = new AudioCtx();
        }
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
      } catch (_) {
        this.ctx = null;
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    playBellNote(freq, startTime, duration = 0.4, volume = 0.14) {
      if (this.muted || !this.ctx) return;

      try {
        const osc = this.ctx.createOscillator();
        const overtone = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const overtoneGain = this.ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, startTime);

        overtone.type = "triangle";
        overtone.frequency.setValueAtTime(freq * 2, startTime);

        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.linearRampToValueAtTime(volume, startTime + 0.009);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

        overtoneGain.gain.setValueAtTime(0.0001, startTime);
        overtoneGain.gain.linearRampToValueAtTime(volume * 0.22, startTime + 0.007);
        overtoneGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration * 0.55);

        osc.connect(gain);
        overtone.connect(overtoneGain);
        overtoneGain.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(startTime);
        overtone.start(startTime);
        osc.stop(startTime + duration + 0.04);
        overtone.stop(startTime + duration + 0.04);
      } catch (_) {
        // 忽略受限瀏覽器的音效例外，避免影響遊戲進行
      }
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
      this.playBellNote(659.25, now, 0.36, 0.13);
      this.playBellNote(987.77, now + 0.06, 0.45, 0.12);
    }

    playCatchSpecial() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const notes = [659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((n, i) => {
        this.playBellNote(n, now + i * 0.05, 0.48, 0.13);
      });
    }

    playMilestone() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const chord = [523.25, 659.25, 783.99, 987.77, 1174.66];
      chord.forEach((n, i) => {
        this.playBellNote(n, now + i * 0.045, 0.9, 0.11);
      });
    }

    playVictory() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const melody = [
        { f: 523.25, t: 0.0, d: 0.34 },
        { f: 659.25, t: 0.13, d: 0.34 },
        { f: 783.99, t: 0.26, d: 0.36 },
        { f: 1046.5, t: 0.4, d: 0.65 },
        { f: 880.0, t: 0.58, d: 0.38 },
        { f: 1046.5, t: 0.74, d: 0.95 }
      ];
      melody.forEach((m) => this.playBellNote(m.f, now + m.t, m.d, 0.13));
    }

    playUiChime() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      this.playBellNote(880.0, now, 0.28, 0.1);
      this.playBellNote(1174.66, now + 0.05, 0.34, 0.08);
    }

    playRevealChime() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      this.playBellNote(659.25, now, 0.3, 0.09);
      this.playBellNote(987.77, now + 0.055, 0.38, 0.09);
      this.playBellNote(1318.5, now + 0.11, 0.44, 0.08);
    }

    playCelebrationBurst() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      notes.forEach((n, i) => {
        this.playBellNote(n, now + i * 0.032, 0.52, 0.11);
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
    rewardScroll: document.getElementById("reward-scroll"),
    rewardTitle: document.getElementById("reward-title"),
    rewardSubtitle: document.getElementById("reward-subtitle"),
    giftTab1: document.getElementById("gift-tab-1"),
    giftTab2: document.getElementById("gift-tab-2"),
    giftTab3: document.getElementById("gift-tab-3"),
    surprisesSection: document.getElementById("surprises-section"),
    rewardAcceptedNote: document.getElementById("reward-accepted-note"),

    giftStep1: document.getElementById("gift-step-1"),
    giftStep2: document.getElementById("gift-step-2"),
    giftStep3: document.getElementById("gift-step-3"),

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
    gift2TapHint: document.getElementById("gift2-tap-hint"),

    voucherModal: document.getElementById("voucher-modal"),
    voucherBackdrop: document.getElementById("voucher-backdrop"),
    voucherModalHint: document.getElementById("voucher-modal-hint"),
    voucherModalKicker: document.getElementById("voucher-modal-kicker"),
    voucherModalBadge: document.getElementById("voucher-modal-badge"),
    voucherModalRecipient: document.getElementById("voucher-modal-recipient"),
    voucherModalName: document.getElementById("voucher-modal-name"),
    voucherModalDesc: document.getElementById("voucher-modal-desc"),
    voucherModalCode: document.getElementById("voucher-modal-code"),
    voucherModalSeal: document.getElementById("voucher-modal-seal"),
    voucherModalFooter: document.getElementById("voucher-modal-footer"),
    closeVoucherBtn: document.getElementById("close-voucher-btn"),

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

  function setText(node, value) {
    if (node) node.textContent = value == null ? "" : String(value);
  }

  function populateConfigContent() {
    document.title = UI.pageTitle || CFG.introTitle;

    setText(el.introTitle, CFG.introTitle);
    setText(el.introSubtitle, CFG.introSubtitle);
    setText(el.startBtn, CFG.startButtonText);
    setText(el.introHint, UI.introHint || "");

    setText(el.scoreTarget, String(GP.targetScore));
    setText(el.scoreUnit, UI.scoreUnit || "");
    setText(el.starlightBanner, UI.starlightBanner || "");

    setText(el.rewardTitle, UI.rewardTitle || CFG.introTitle);
    setText(el.rewardSubtitle, UI.rewardSubtitle || "");
    setText(el.giftTab1, UI.giftTab1 || "第 1 份");
    setText(el.giftTab2, UI.giftTab2 || "第 2 份");
    setText(el.giftTab3, UI.giftTab3 || "聖誕信");

    setText(el.gift1Badge, CFG.gift1.badge);
    setText(el.gift1Title, CFG.gift1.title);
    setText(el.gift1TapHint, UI.gift1TapHint || "");
    setText(el.gift1BackTitle, CFG.gift1.backTitle || CFG.gift1.title);
    setText(el.gift1Content, CFG.gift1.content);
    setText(el.gift1FlipBackHint, UI.gift1FlipBackHint || "");

    setText(el.gift2Badge, CFG.gift2.badge);
    setText(el.gift2Title, CFG.gift2.title);
    setText(el.gift2VoucherName, CFG.gift2.voucherName);
    setText(el.gift2VoucherDesc, CFG.gift2.voucherDesc);
    setText(el.gift2VoucherCode, CFG.gift2.voucherCode);
    setText(el.gift2TapHint, UI.gift2TapHint || CFG.gift2.voucherFooter);

    setText(el.voucherModalHint, UI.voucherModalHint || "");
    setText(el.voucherModalKicker, CFG.gift2.title);
    setText(el.voucherModalBadge, CFG.gift2.badge);
    setText(el.voucherModalRecipient, `${CFG.gift2.voucherRecipientPrefix || ""}${CFG.recipientName}`);
    setText(el.voucherModalName, CFG.gift2.voucherName);
    setText(el.voucherModalDesc, CFG.gift2.voucherDesc);
    setText(el.voucherModalCode, CFG.gift2.voucherCode);
    setText(el.voucherModalSeal, UI.voucherSealText || "");
    setText(el.voucherModalFooter, CFG.gift2.voucherFooter);
    setText(el.closeVoucherBtn, UI.voucherCloseText || "");

    setText(el.finalBadge, UI.finalBadge || "");
    setText(el.envelopeLabel, CFG.finalLetter.envelopeLabel);
    setText(el.envelopeHint, UI.envelopeHint || "");
    setText(el.rewardAcceptedNote, CFG.finalLetter.afterClickMessage);
    setText(el.replayBtn, UI.replayButtonText || "");

    setText(el.letterGreeting, CFG.finalLetter.greeting);
    setText(el.letterSignature, CFG.finalLetter.signature);
    setText(el.skipTypewriterBtn, UI.skipTypewriterText || "");
    setText(el.acceptLetterBtn, CFG.finalLetter.actionButtonText);
    setText(el.afterClickMessage, CFG.finalLetter.afterClickMessage);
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
    revealedGiftStep: 1,

    snowLevel: 0.25,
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
    for (let i = 0; i < 48; i++) {
      state.bgStars.push({
        x: Math.random(),
        y: rand(0.03, 0.58),
        r: rand(0.7, 2.1),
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

  let gift2RevealTimer = null;
  let acceptCloseTimer = null;
  let activeGiftTab = 1;
  let switchedToFinalOnce = false;

  function updateGiftProgressUi() {
    const unlocked = state.revealedGiftStep;
    const tabs = [
      { btn: el.giftTab1, step: 1 },
      { btn: el.giftTab2, step: 2 },
      { btn: el.giftTab3, step: 3 }
    ];
    tabs.forEach(({ btn, step }) => {
      if (!btn) return;
      btn.disabled = unlocked < step;
      btn.classList.toggle("is-active", activeGiftTab === step);
    });
  }

  /* ==========================================================================
     禮物依序呈現與免捲動切換（1 → 1+2 → 收掉前兩份、獨留第 3 份壓軸信封）
     ========================================================================== */
  function showGiftView(stepNumber, playSound = false) {
    if (stepNumber > state.revealedGiftStep) return;
    activeGiftTab = stepNumber;
    updateGiftProgressUi();

    if (stepNumber === 3) {
      // 收起第 1、2 份，單獨在畫面中央呈現第 3 份立體聖誕信封（零捲動）
      if (el.surprisesSection) el.surprisesSection.hidden = true;
      el.giftStep3.hidden = false;
      el.giftStep3.classList.remove("is-revealed");
      if (playSound) sound.playRevealChime();
      requestAnimationFrame(() => {
        el.giftStep3.classList.add("is-revealed");
      });
    } else {
      // 呈現第 1 份（以及已解鎖時的第 2 份）
      el.giftStep3.classList.remove("is-revealed");
      el.giftStep3.hidden = true;
      if (el.surprisesSection) el.surprisesSection.hidden = false;

      el.giftStep1.hidden = false;
      el.giftStep1.classList.add("is-revealed");

      if (state.revealedGiftStep >= 2) {
        el.giftStep2.hidden = false;
        requestAnimationFrame(() => {
          el.giftStep2.classList.add("is-revealed");
        });
      } else {
        el.giftStep2.classList.remove("is-revealed");
        el.giftStep2.hidden = true;
      }
      if (playSound) sound.playUiChime();
    }
  }

  function revealGiftStep(stepNumber, switchNow = true) {
    if (stepNumber <= state.revealedGiftStep) return;
    state.revealedGiftStep = stepNumber;

    if (stepNumber === 2) {
      activeGiftTab = 2;
      updateGiftProgressUi();
      sound.playRevealChime();
      if (el.surprisesSection) el.surprisesSection.hidden = false;
      el.giftStep2.hidden = false;
      requestAnimationFrame(() => {
        el.giftStep2.classList.add("is-revealed");
      });
    } else if (stepNumber === 3) {
      updateGiftProgressUi();
      if (switchNow) {
        switchedToFinalOnce = true;
        showGiftView(3, true);
      }
    }
  }

  function resetRewardInteractions() {
    if (gift2RevealTimer) {
      clearTimeout(gift2RevealTimer);
      gift2RevealTimer = null;
    }
    if (acceptCloseTimer) {
      clearTimeout(acceptCloseTimer);
      acceptCloseTimer = null;
    }
    state.revealedGiftStep = 1;
    activeGiftTab = 1;
    switchedToFinalOnce = false;
    updateGiftProgressUi();

    if (el.surprisesSection) el.surprisesSection.hidden = false;
    el.giftStep1.hidden = false;
    el.giftStep1.classList.add("is-revealed");

    el.giftStep2.classList.remove("is-revealed");
    el.giftStep2.hidden = true;

    el.giftStep3.classList.remove("is-revealed");
    el.giftStep3.hidden = true;

    el.gift1Card.classList.remove("is-flipped");
    el.gift1Card.setAttribute("aria-pressed", "false");
    el.envelopeBtn.classList.remove("is-opening");
    el.afterClickMessage.classList.remove("is-visible");
    if (el.rewardAcceptedNote) el.rewardAcceptedNote.hidden = true;
  }

  /* ==========================================================================
     遊戲流程：開始、加分、階段解鎖、通關過場
     ========================================================================== */
  function startGame() {
    sound.unlock();
    sound.playUiChime();
    resizeCanvases();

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

    closeVoucherModal(true);
    closeLetterModal(true);
    resetRewardInteractions();

    updateHud();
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

    // 里程碑 2（65 分）：全場聖誕樹與燈串盛大點燈 + 星光加倍時刻
    if (!state.milestone2Reached && state.score >= GP.milestone2Score) {
      state.milestone2Reached = true;
      state.targetTreeLights = 1.0;
      state.targetStarlightGlow = 1.0;
      sound.playMilestone();
      showToast(CFG.milestone65Toast, 2800);
      spawnBurst(state.width * 0.5, state.height * 0.42, "#FFD166", 28, true);
      spawnBurst(state.width * 0.16, state.height * 0.72, "#FFD166", 12, true);
      spawnBurst(state.width * 0.84, state.height * 0.72, "#FFD166", 12, true);
    }

    // 里程碑 3（100 分）：1.5 秒金色雪花煙火過場
    if (!state.milestone3Reached && state.score >= GP.targetScore) {
      state.milestone3Reached = true;
      state.mode = "celebrating";
      state.celebrateTimer = 1.45;
      state.fireworkCooldown = 0;
      state.items = [];
      sound.playVictory();
      showToast(UI.milestone100Toast || "", 1400);
      spawnFirework(state.width * 0.5, state.height * 0.34);
    }

    updateHud();
  }

  function enterRewardStage() {
    state.mode = "reward";
    state.items = [];
    state.targetSnowLevel = 0.65;
    state.targetTreeLights = 1.0;
    state.targetStarlightGlow = 0.48;
    el.hud.classList.remove("is-visible");
    el.hud.setAttribute("aria-hidden", "true");
    el.hud.hidden = true;
    el.starlightBanner.classList.remove("is-active");

    resetRewardInteractions();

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
      const r = Math.random();
      if (r < 0.28) {
        type = "gift";
        points = GP.giftScore;
        speedY = rand(170, 204) * hScale;
        radius = 22;
      }
    } else if (!state.milestone2Reached) {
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
    const assist = state.playElapsed > 25 ? 0.68 : 1.0;
    if (!state.milestone1Reached) {
      return rand(1.38, 1.62) * assist;
    }
    if (!state.milestone2Reached) {
      return rand(1.32, 1.58) * assist;
    }
    return rand(0.56, 0.72) * assist;
  }

  /* ==========================================================================
     粒子與浮動文字系統
     ========================================================================== */
  function spawnBurst(x, y, color, count, withSnowflakes = false) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + rand(-0.25, 0.25);
      const speed = rand(65, 210);
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - rand(20, 60),
        size: rand(2.2, 5.2),
        color,
        alpha: 1,
        life: rand(0.42, 0.78),
        maxLife: 0.78,
        kind: withSnowflakes && i % 3 === 0 ? "spark" : "dot"
      });
    }
  }

  function spawnFirework(x, y) {
    const palette = ["#FFD166", "#FFF5D6", "#E63946", "#F8FAFC"];
    for (let i = 0; i < 38; i++) {
      const angle = (Math.PI * 2 * i) / 38 + rand(-0.15, 0.15);
      const speed = rand(80, 250);
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: rand(2.4, 5.4),
        color: palette[i % palette.length],
        alpha: 1,
        life: rand(0.68, 1.15),
        maxLife: 1.15,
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
      life: 0.9,
      maxLife: 0.9
    });
  }

  /* ==========================================================================
     俐落快速的純向量愛心、雪花、星芒慶祝噴發（零 Emoji）
     ========================================================================== */
  function triggerLoveSnowBurst() {
    sound.unlock();
    sound.playCelebrationBurst();

    const shapes = ["heart", "snow", "star", "heart", "star", "snow"];
    const heartColors = ["#E63946", "#FF6B7A", "#FFD166"];

    // 1) 主按鈕位置瞬發爆發（高速上衝並俐落散開）
    for (let i = 0; i < 42; i++) {
      const shape = shapes[i % shapes.length];
      const angle = rand(-Math.PI * 0.92, -Math.PI * 0.08);
      const speed = rand(260, 580);
      const maxLife = rand(0.85, 1.32);
      state.confettiParticles.push({
        x: state.width * 0.5 + rand(-36, 36),
        y: state.height * 0.72 + rand(-12, 12),
        vx: Math.cos(angle) * speed * 0.72,
        vy: Math.sin(angle) * speed,
        gravity: 760,
        size: shape === "snow" ? rand(7, 11) : rand(8, 13),
        shape,
        color:
          shape === "heart"
            ? heartColors[i % heartColors.length]
            : shape === "star"
              ? "#FFD166"
              : "#F8FAFC",
        rotation: rand(-0.5, 0.5),
        rotSpeed: rand(-4.5, 4.5),
        alpha: 1,
        life: maxLife,
        maxLife
      });
    }

    // 2) 上方快速灑落的晶瑩雪花與金星雨
    for (let i = 0; i < 24; i++) {
      const shape = i % 2 === 0 ? "snow" : "star";
      const maxLife = rand(0.9, 1.38);
      state.confettiParticles.push({
        x: rand(18, state.width - 18),
        y: rand(-30, state.height * 0.16),
        vx: rand(-55, 55),
        vy: rand(220, 390),
        gravity: 220,
        size: rand(7, 11),
        shape,
        color: shape === "star" ? "#FFD166" : "#F8FAFC",
        rotation: rand(0, Math.PI),
        rotSpeed: rand(-3.6, 3.6),
        alpha: 1,
        life: maxLife,
        maxLife
      });
    }
  }

  /* ==========================================================================
     Canvas 更新循環
     ========================================================================== */
  function update(dt) {
    state.time += dt;

    state.snowLevel += (state.targetSnowLevel - state.snowLevel) * Math.min(1, dt * 2.4);
    state.treeLightsOpacity += (state.targetTreeLights - state.treeLightsOpacity) * Math.min(1, dt * 2.6);
    state.starlightGlow += (state.targetStarlightGlow - state.starlightGlow) * Math.min(1, dt * 2.2);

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

    if (state.mode === "playing") {
      state.playElapsed += dt;

      const keySpeed = state.width * 1.15;
      if (state.keys.left) state.player.targetX -= keySpeed * dt;
      if (state.keys.right) state.player.targetX += keySpeed * dt;
      state.player.targetX = clamp(state.player.targetX, 36, state.width - 36);

      const prevX = state.player.x;
      state.player.x += (state.player.targetX - state.player.x) * Math.min(1, dt * 18);
      state.player.vx = (state.player.x - prevX) / Math.max(dt, 0.001);
      state.player.catchFlash = Math.max(0, state.player.catchFlash - dt * 3.8);

      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        spawnFallingItem();
        state.spawnTimer = getNextSpawnInterval();
      }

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

    if (state.mode === "celebrating") {
      state.celebrateTimer -= dt;
      state.fireworkCooldown -= dt;
      if (state.fireworkCooldown <= 0 && state.celebrateTimer > 0.2) {
        spawnFirework(rand(state.width * 0.2, state.width * 0.8), rand(state.height * 0.2, state.height * 0.52));
        state.fireworkCooldown = 0.32;
      }
      if (state.celebrateTimer <= 0) {
        enterRewardStage();
      }
    }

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

    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        state.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y -= 50 * dt;
    }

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
      c.alpha = clamp(c.life / (c.maxLife * 0.35), 0, 1);
    }
  }

  /* ==========================================================================
     Canvas 繪製函式（純向量，含盛大聖誕樹與燈串點燈）
     ========================================================================== */
  function drawBackground() {
    const w = state.width;
    const h = state.height;

    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, "#0B1026");
    skyGrad.addColorStop(0.58, "#13203E");
    skyGrad.addColorStop(1, "#1B2A4A");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // 65 分星光加倍時刻：夜空上方與樹林暖金氛圍
    if (state.starlightGlow > 0.01) {
      const topGlow = ctx.createRadialGradient(w * 0.5, h * 0.14, 10, w * 0.5, h * 0.14, w * 0.92);
      topGlow.addColorStop(0, `rgba(255, 209, 102, ${0.24 * state.starlightGlow})`);
      topGlow.addColorStop(0.55, `rgba(255, 209, 102, ${0.07 * state.starlightGlow})`);
      topGlow.addColorStop(1, "rgba(255, 209, 102, 0)");
      ctx.fillStyle = topGlow;
      ctx.fillRect(0, 0, w, h);
    }

    // 閃爍夜空微星
    for (const st of state.bgStars) {
      const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(state.time * st.speed + st.phase));
      ctx.fillStyle = `rgba(255, 245, 214, ${twinkle * 0.8})`;
      ctx.beginPath();
      ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 65 分後：夜空懸掛暖金節慶燈串
    if (state.treeLightsOpacity > 0.01) {
      drawFestiveStringLights(w, h, state.treeLightsOpacity);
    }

    // 遠景雪坡與三棵盛大點燈聖誕樹
    drawWinterHillsAndTrees(w, h);
  }

  function drawFestiveStringLights(w, h, op) {
    ctx.save();

    const strands = [
      { x1: -8, y1: h * 0.68, cx: w * 0.25, cy: h * 0.76, x2: w * 0.5, y2: h * 0.7, count: 10 },
      { x1: w * 0.5, y1: h * 0.7, cx: w * 0.75, cy: h * 0.76, x2: w + 8, y2: h * 0.68, count: 10 }
    ];
    const bulbPalette = ["#FFD166", "#FFF3C4", "#E63946", "#FFD166", "#52B788"];

    for (let sIdx = 0; sIdx < strands.length; sIdx++) {
      const st = strands[sIdx];
      // 柔和燈線
      ctx.strokeStyle = `rgba(255, 226, 154, ${0.22 * op})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(st.x1, st.y1);
      ctx.quadraticCurveTo(st.cx, st.cy, st.x2, st.y2);
      ctx.stroke();

      // 沿曲線排列暖光燈泡
      for (let i = 1; i < st.count; i++) {
        const t = i / st.count;
        const inv = 1 - t;
        const bx = inv * inv * st.x1 + 2 * inv * t * st.cx + t * t * st.x2;
        const by = inv * inv * st.y1 + 2 * inv * t * st.cy + t * t * st.y2;
        const color = bulbPalette[(i + sIdx * 3) % bulbPalette.length];
        const pulse = 0.62 + 0.38 * Math.sin(state.time * 4.1 + i * 0.75 + sIdx * 2.1);

        const halo = ctx.createRadialGradient(bx, by, 0.5, bx, by, 10);
        halo.addColorStop(0, color);
        halo.addColorStop(1, "rgba(255, 209, 102, 0)");
        ctx.globalAlpha = op * pulse * 0.5;
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(bx, by, 10, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = op * pulse;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(bx, by, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.globalAlpha = 1;
    ctx.restore();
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

    // 65 分點燈後：三棵樹後方與雪丘上的暖金映光
    if (state.treeLightsOpacity > 0.01) {
      const op = state.treeLightsOpacity;
      const ridgeGlow = ctx.createRadialGradient(w * 0.5, h * 0.84, 14, w * 0.5, h * 0.84, w * 0.64);
      ridgeGlow.addColorStop(0, `rgba(255, 209, 102, ${0.24 * op})`);
      ridgeGlow.addColorStop(0.6, `rgba(255, 190, 92, ${0.08 * op})`);
      ridgeGlow.addColorStop(1, "rgba(255, 209, 102, 0)");
      ctx.fillStyle = ridgeGlow;
      ctx.fillRect(0, h * 0.58, w, h * 0.42);
    }

    // 三棵聖誕樹皆於 65 分盛大點燈！
    drawSilhouetteTree(w * 0.14, h * 0.88, 60, 108, "sideLeft");
    drawSilhouetteTree(w * 0.86, h * 0.87, 56, 102, "sideRight");
    drawSilhouetteTree(w * 0.5, h * 0.88, 108, 186, "hero");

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

    // 雪地上的點點暖光倒影
    if (state.treeLightsOpacity > 0.01) {
      const op = state.treeLightsOpacity;
      const reflections = [
        { x: w * 0.14, y: h * 0.93, r: 28, c: "rgba(255, 209, 102, 0.18)" },
        { x: w * 0.5, y: h * 0.92, r: 58, c: "rgba(255, 209, 102, 0.24)" },
        { x: w * 0.86, y: h * 0.93, r: 26, c: "rgba(255, 209, 102, 0.16)" }
      ];
      ctx.save();
      for (const ref of reflections) {
        const g = ctx.createRadialGradient(ref.x, ref.y, 2, ref.x, ref.y, ref.r);
        g.addColorStop(0, ref.c);
        g.addColorStop(1, "rgba(255, 209, 102, 0)");
        ctx.globalAlpha = op;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(ref.x, ref.y, ref.r, ref.r * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawSilhouetteTree(cx, baseY, treeW, treeH, variant) {
    const isHero = variant === "hero";
    ctx.save();
    ctx.fillStyle = isHero ? "rgba(13, 28, 46, 0.95)" : "rgba(11, 22, 42, 0.86)";

    const layers = [
      { yTop: baseY - treeH, yBot: baseY - treeH * 0.52, halfW: treeW * 0.35 },
      { yTop: baseY - treeH * 0.72, yBot: baseY - treeH * 0.26, halfW: treeW * 0.49 },
      { yTop: baseY - treeH * 0.44, yBot: baseY, halfW: treeW * 0.64 }
    ];

    for (const l of layers) {
      ctx.beginPath();
      ctx.moveTo(cx, l.yTop);
      ctx.lineTo(cx - l.halfW, l.yBot);
      ctx.lineTo(cx + l.halfW, l.yBot);
      ctx.closePath();
      ctx.fill();
    }

    // 65 分後：全樹密集彩燈、金色花環燈帶與星芒樹頂
    if (state.treeLightsOpacity > 0.01) {
      const op = state.treeLightsOpacity;
      const topY = baseY - treeH - 3;

      // 樹頂暖金星芒光暈
      const topR = isHero ? 32 : 18;
      const topGlow = ctx.createRadialGradient(cx, topY, 2, cx, topY, topR);
      topGlow.addColorStop(0, `rgba(255, 232, 165, ${0.95 * op})`);
      topGlow.addColorStop(0.45, `rgba(255, 209, 102, ${0.42 * op})`);
      topGlow.addColorStop(1, "rgba(255, 209, 102, 0)");
      ctx.fillStyle = topGlow;
      ctx.beginPath();
      ctx.arc(cx, topY, topR, 0, Math.PI * 2);
      ctx.fill();

      drawFourPointStar(cx, topY, isHero ? 10.5 : 6.2, `rgba(255, 238, 180, ${op})`);
      drawFourPointStar(cx, topY, isHero ? 5 : 3, `rgba(255, 255, 245, ${op})`);

      // 金色弧形燈帶（三層樹身皆纏繞暖光花環）
      const garlands = isHero
        ? [
            { yL: 0.76, yR: 0.68, wFrac: 0.22 },
            { yL: 0.56, yR: 0.46, wFrac: 0.36 },
            { yL: 0.34, yR: 0.23, wFrac: 0.49 },
            { yL: 0.14, yR: 0.07, wFrac: 0.58 }
          ]
        : [
            { yL: 0.66, yR: 0.56, wFrac: 0.28 },
            { yL: 0.38, yR: 0.28, wFrac: 0.45 }
          ];

      ctx.strokeStyle = `rgba(255, 218, 128, ${0.42 * op})`;
      ctx.lineWidth = isHero ? 1.4 : 1.05;
      for (const g of garlands) {
        const x1 = cx - treeW * g.wFrac;
        const y1 = baseY - treeH * g.yL;
        const x2 = cx + treeW * g.wFrac;
        const y2 = baseY - treeH * g.yR;
        const midY = (y1 + y2) * 0.5 + (isHero ? 10 : 6);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo(cx, midY, x2, y2);
        ctx.stroke();
      }

      // 密集彩燈泡座標（主樹 26 顆，左右樹各 11 顆）
      const bulbs = isHero
        ? [
            { fx: -0.09, fy: 0.85, c: "#FFD166", p: 0.1 },
            { fx: 0.11, fy: 0.81, c: "#E63946", p: 1.2 },
            { fx: -0.18, fy: 0.72, c: "#FFF5D6", p: 2.0 },
            { fx: 0.01, fy: 0.71, c: "#FFD166", p: 0.7 },
            { fx: 0.2, fy: 0.68, c: "#52B788", p: 2.8 },
            { fx: -0.26, fy: 0.6, c: "#E63946", p: 1.5 },
            { fx: -0.09, fy: 0.58, c: "#FFD166", p: 3.4 },
            { fx: 0.09, fy: 0.56, c: "#FFF5D6", p: 0.4 },
            { fx: 0.27, fy: 0.54, c: "#FFD166", p: 2.2 },
            { fx: -0.34, fy: 0.46, c: "#52B788", p: 3.1 },
            { fx: -0.16, fy: 0.45, c: "#E63946", p: 0.9 },
            { fx: 0.02, fy: 0.44, c: "#FFD166", p: 1.9 },
            { fx: 0.2, fy: 0.42, c: "#E63946", p: 3.8 },
            { fx: 0.35, fy: 0.4, c: "#FFF5D6", p: 2.5 },
            { fx: -0.4, fy: 0.31, c: "#FFD166", p: 1.1 },
            { fx: -0.22, fy: 0.3, c: "#FFF5D6", p: 2.9 },
            { fx: -0.04, fy: 0.29, c: "#52B788", p: 0.3 },
            { fx: 0.15, fy: 0.28, c: "#FFD166", p: 3.6 },
            { fx: 0.33, fy: 0.26, c: "#E63946", p: 1.7 },
            { fx: -0.46, fy: 0.17, c: "#E63946", p: 2.4 },
            { fx: -0.29, fy: 0.16, c: "#FFD166", p: 0.6 },
            { fx: -0.12, fy: 0.15, c: "#FFF5D6", p: 3.2 },
            { fx: 0.06, fy: 0.15, c: "#E63946", p: 1.4 },
            { fx: 0.24, fy: 0.14, c: "#52B788", p: 2.7 },
            { fx: 0.42, fy: 0.12, c: "#FFD166", p: 0.8 },
            { fx: -0.34, fy: 0.06, c: "#FFF5D6", p: 1.8 }
          ]
        : [
            { fx: -0.1, fy: 0.8, c: "#FFD166", p: 0.4 },
            { fx: 0.12, fy: 0.74, c: "#E63946", p: 1.7 },
            { fx: -0.22, fy: 0.61, c: "#FFF5D6", p: 2.8 },
            { fx: 0.04, fy: 0.58, c: "#FFD166", p: 0.9 },
            { fx: 0.24, fy: 0.54, c: "#52B788", p: 3.1 },
            { fx: -0.32, fy: 0.4, c: "#E63946", p: 1.2 },
            { fx: -0.08, fy: 0.37, c: "#FFD166", p: 2.3 },
            { fx: 0.18, fy: 0.35, c: "#FFF5D6", p: 0.6 },
            { fx: -0.38, fy: 0.2, c: "#FFD166", p: 3.4 },
            { fx: -0.06, fy: 0.18, c: "#E63946", p: 1.9 },
            { fx: 0.28, fy: 0.16, c: "#FFD166", p: 2.6 }
          ];

      const bulbR = isHero ? 3.2 : 2.3;
      const haloR = isHero ? 11 : 7.5;
      const phaseOffset = variant === "sideRight" ? 1.8 : variant === "sideLeft" ? 0.9 : 0;

      for (const b of bulbs) {
        const bx = cx + b.fx * treeW;
        const by = baseY - b.fy * treeH;
        const pulse = 0.55 + 0.45 * Math.sin(state.time * 4.2 + b.p + phaseOffset);

        const glow = ctx.createRadialGradient(bx, by, 0.5, bx, by, haloR);
        glow.addColorStop(0, b.c);
        glow.addColorStop(1, "rgba(255, 209, 102, 0)");
        ctx.globalAlpha = op * pulse * 0.52;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(bx, by, haloR, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = op * pulse;
        ctx.fillStyle = b.c;
        ctx.beginPath();
        ctx.arc(bx, by, bulbR, 0, Math.PI * 2);
        ctx.fill();
      }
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

  function drawFourPointStar(cx, cy, r, fillStyle, targetCtx = ctx) {
    targetCtx.save();
    targetCtx.fillStyle = fillStyle;
    targetCtx.beginPath();
    const inner = r * 0.34;
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : inner;
      const px = cx + Math.cos(angle) * rad;
      const py = cy + Math.sin(angle) * rad;
      if (i === 0) targetCtx.moveTo(px, py);
      else targetCtx.lineTo(px, py);
    }
    targetCtx.closePath();
    targetCtx.fill();
    targetCtx.restore();
  }

  function drawVectorHeart(targetCtx, cx, cy, size, fillStyle) {
    targetCtx.save();
    targetCtx.translate(cx, cy);
    targetCtx.fillStyle = fillStyle;
    const s = size * 0.55;
    targetCtx.beginPath();
    targetCtx.moveTo(0, s * 0.72);
    targetCtx.bezierCurveTo(-s * 1.45, -s * 0.2, -s * 0.9, -s * 1.35, 0, -s * 0.45);
    targetCtx.bezierCurveTo(s * 0.9, -s * 1.35, s * 1.45, -s * 0.2, 0, s * 0.72);
    targetCtx.closePath();
    targetCtx.fill();
    targetCtx.restore();
  }

  function drawVectorSnowflake(targetCtx, cx, cy, size, strokeStyle) {
    targetCtx.save();
    targetCtx.translate(cx, cy);
    targetCtx.strokeStyle = strokeStyle;
    targetCtx.lineWidth = Math.max(1.3, size * 0.16);
    targetCtx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      targetCtx.save();
      targetCtx.rotate((i * Math.PI) / 3);
      targetCtx.beginPath();
      targetCtx.moveTo(0, -size);
      targetCtx.lineTo(0, size);
      // 兩端雪花小分叉
      targetCtx.moveTo(-size * 0.26, -size * 0.62);
      targetCtx.lineTo(0, -size * 0.4);
      targetCtx.lineTo(size * 0.26, -size * 0.62);
      targetCtx.moveTo(-size * 0.26, size * 0.62);
      targetCtx.lineTo(0, size * 0.4);
      targetCtx.lineTo(size * 0.26, size * 0.62);
      targetCtx.stroke();
      targetCtx.restore();
    }
    targetCtx.restore();
  }

  /* 專屬高分道具純向量繪製（零 Emoji） */
  function drawSpecialItemVector(style) {
    if (style === "heart") {
      drawVectorHeart(ctx, 0, 2, 22, "#E63946");
      drawVectorHeart(ctx, 0, 1, 13, "#FFD166");
      return;
    }
    if (style === "star") {
      drawFourPointStar(0, 0, 16, "#FFD166");
      drawFourPointStar(0, 0, 8, "#FFFDF5");
      return;
    }

    // 預設 "cocoa"：精緻熱可可馬克杯（帶奶泡與嬝嬝金煙）
    // 升起的暖金熱氣
    ctx.strokeStyle = "rgba(255, 240, 195, 0.82)";
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    const wave = Math.sin(state.time * 5) * 1.6;
    ctx.beginPath();
    ctx.moveTo(-4, -12);
    ctx.quadraticCurveTo(-6 + wave, -16, -3, -19);
    ctx.moveTo(3, -12);
    ctx.quadraticCurveTo(5 - wave, -16, 2, -19);
    ctx.stroke();

    // 杯耳
    ctx.strokeStyle = "#F8FAFC";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(10.5, 2, 5.2, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();

    // 杯身
    ctx.fillStyle = "#E63946";
    roundRectPath(ctx, -11, -7, 21, 19, 4.5);
    ctx.fill();

    // 金色節慶條紋
    ctx.fillStyle = "#FFD166";
    ctx.fillRect(-11, 2, 21, 3.2);

    // 白色鮮奶油頂蓋
    ctx.fillStyle = "#FFF8EE";
    ctx.beginPath();
    ctx.ellipse(-0.5, -7, 10.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 奶油上的小金星點綴
    drawFourPointStar(-0.5, -7.5, 3.4, "#FFD166");
  }

  /* 主角純向量繪製（零 Emoji） */
  function drawPlayerVector(style) {
    if (style === "giftbag") {
      // 聖誕紅絨禮物袋
      ctx.fillStyle = "#D62839";
      ctx.beginPath();
      ctx.moveTo(-16, -8);
      ctx.quadraticCurveTo(-24, 14, 0, 16);
      ctx.quadraticCurveTo(24, 14, 16, -8);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#E63946";
      ctx.beginPath();
      ctx.moveTo(-12, -16);
      ctx.lineTo(12, -16);
      ctx.lineTo(8, -7);
      ctx.lineTo(-8, -7);
      ctx.closePath();
      ctx.fill();

      // 金色束口緞帶
      ctx.fillStyle = "#FFD166";
      roundRectPath(ctx, -13, -10, 26, 4.5, 2);
      ctx.fill();
      return;
    }

    // 預設 "sleigh"：精緻聖誕雪橇（暖金滑軌 + 聖誕紅橇身 + 禮物剪影）
    // 橇內小禮物剪影
    ctx.fillStyle = "#FFD166";
    roundRectPath(ctx, -14, -15, 13, 12, 2.5);
    ctx.fill();
    ctx.fillStyle = "#E63946";
    ctx.fillRect(-9, -15, 3, 12);

    ctx.fillStyle = "#F8FAFC";
    roundRectPath(ctx, -1, -12, 11, 10, 2.5);
    ctx.fill();
    ctx.fillStyle = "#E63946";
    ctx.fillRect(3, -12, 2.8, 10);

    // 聖誕紅雪橇車身
    ctx.fillStyle = "#E63946";
    ctx.beginPath();
    ctx.moveTo(-22, -6);
    ctx.lineTo(18, -6);
    ctx.quadraticCurveTo(24, -6, 22, 2);
    ctx.lineTo(16, 8);
    ctx.lineTo(-18, 8);
    ctx.quadraticCurveTo(-24, 6, -22, -6);
    ctx.closePath();
    ctx.fill();

    // 金色車身滾邊
    ctx.strokeStyle = "#FFD166";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-21, -4.5);
    ctx.lineTo(18, -4.5);
    ctx.stroke();

    // 支撐桿
    ctx.strokeStyle = "#E9B949";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-12, 8);
    ctx.lineTo(-12, 14);
    ctx.moveTo(10, 8);
    ctx.lineTo(10, 14);
    ctx.stroke();

    // 暖金弧形雪橇滑軌
    ctx.strokeStyle = "#FFD166";
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-24, 14);
    ctx.lineTo(19, 14);
    ctx.quadraticCurveTo(28, 14, 27, 4);
    ctx.stroke();
  }

  function drawFallingItems() {
    for (const item of state.items) {
      ctx.save();
      ctx.translate(item.x, item.y);

      if (item.type === "star") {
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
        const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 28);
        glow.addColorStop(0, "rgba(230, 57, 70, 0.35)");
        glow.addColorStop(1, "rgba(230, 57, 70, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(Math.sin(state.time * 3 + item.wobblePhase) * 0.14);

        const s = 15;
        ctx.fillStyle = "#E63946";
        roundRectPath(ctx, -s, -s + 3, s * 2, s * 2 - 3, 4);
        ctx.fill();

        ctx.fillStyle = "#F04E5A";
        roundRectPath(ctx, -s - 2, -s - 1, s * 2 + 4, 8, 3);
        ctx.fill();

        ctx.fillStyle = "#FFD166";
        ctx.fillRect(-3, -s - 1, 6, s * 2 + 1);
        ctx.fillRect(-s, 1, s * 2, 5);

        ctx.strokeStyle = "#FFD166";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(-5, -s - 3, 5, 3, -0.35, 0, Math.PI * 2);
        ctx.ellipse(5, -s - 3, 5, 3, 0.35, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const pulse = 1 + 0.08 * Math.sin(state.time * 7);
        const halo = ctx.createRadialGradient(0, 0, 6, 0, 0, 34 * pulse);
        halo.addColorStop(0, "rgba(255, 226, 154, 0.72)");
        halo.addColorStop(0.55, "rgba(255, 209, 102, 0.24)");
        halo.addColorStop(1, "rgba(255, 209, 102, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, 34 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(255, 226, 154, 0.86)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, 22 * pulse, 0, Math.PI * 2);
        ctx.stroke();

        drawSpecialItemVector(CFG.specialItemStyle || "cocoa");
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
    const tilt = clamp(p.vx * 0.00055, -0.2, 0.2);
    const flash = p.catchFlash;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(tilt);

    const auraR = 44 + flash * 14;
    const aura = ctx.createRadialGradient(0, 4, 6, 0, 4, auraR);
    aura.addColorStop(0, `rgba(255, 209, 102, ${0.42 + flash * 0.36})`);
    aura.addColorStop(0.6, `rgba(255, 209, 102, ${0.12 + flash * 0.14})`);
    aura.addColorStop(1, "rgba(255, 209, 102, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 4, auraR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(255, 226, 154, ${0.38 + flash * 0.5})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 17, 34, 8, 0, 0, Math.PI * 2);
    ctx.stroke();

    const scale = 1 + flash * 0.12;
    ctx.scale(scale, scale);
    drawPlayerVector(CFG.playerStyle || "sleigh");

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
      ctx.fillStyle = "rgba(11, 16, 38, 0.68)";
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
    for (const c of state.confettiParticles) {
      confettiCtx.save();
      confettiCtx.globalAlpha = c.alpha;
      confettiCtx.translate(c.x, c.y);
      confettiCtx.rotate(c.rotation);

      if (c.shape === "heart") {
        drawVectorHeart(confettiCtx, 0, 0, c.size, c.color);
      } else if (c.shape === "snow") {
        drawVectorSnowflake(confettiCtx, 0, 0, c.size * 0.85, c.color);
      } else {
        drawFourPointStar(0, 0, c.size * 0.85, c.color, confettiCtx);
      }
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

  el.appShell.addEventListener("pointerdown", (e) => {
    if (state.mode !== "playing") return;
    if (e.target && e.target.closest && e.target.closest("#mute-btn")) return;
    setTargetFromClientX(e.clientX);
  });

  el.appShell.addEventListener("pointermove", (e) => {
    if (state.mode !== "playing") return;
    if (e.pointerType === "mouse" || e.buttons > 0 || e.pressure > 0) {
      setTargetFromClientX(e.clientX);
    }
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
    } else if (e.key === "Escape") {
      if (el.letterModal.classList.contains("is-open")) {
        closeLetterModal();
      } else if (el.voucherModal.classList.contains("is-open")) {
        closeVoucherModal();
      }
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
     階段三：依序開箱互動（禮物 1 翻牌 → 禮物 2 兌換券截圖 → 禮物 3 壓軸信）
     ========================================================================== */
  function toggleGift1Flip() {
    sound.unlock();
    sound.playUiChime();
    const flipped = el.gift1Card.classList.toggle("is-flipped");
    el.gift1Card.setAttribute("aria-pressed", String(flipped));

    // 拆開第 1 份（空盒）後，先停頓 2.2 秒讓他看完反應，再浮現第 2 份禮物
    if (state.revealedGiftStep < 2 && !gift2RevealTimer) {
      const delay = typeof GP.gift2RevealDelayMs === "number" ? GP.gift2RevealDelayMs : 2200;
      gift2RevealTimer = setTimeout(() => {
        gift2RevealTimer = null;
        if (state.mode === "reward") {
          revealGiftStep(2, true);
        }
      }, delay);
    }
  }

  function openVoucherModal() {
    sound.unlock();
    sound.playUiChime();
    el.voucherModal.hidden = false;
    el.voucherModal.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
      el.voucherModal.classList.add("is-open");
    });

    // 點開兌換券後，預備呈現壓軸大獎（立體聖誕信封）
    if (state.revealedGiftStep < 3) {
      revealGiftStep(3, false);
    }
  }

  function closeVoucherModal(immediate = false) {
    const wasOpen = el.voucherModal.classList.contains("is-open");
    el.voucherModal.classList.remove("is-open");
    el.voucherModal.setAttribute("aria-hidden", "true");
    if (immediate) {
      el.voucherModal.hidden = true;
    } else {
      setTimeout(() => {
        if (!el.voucherModal.classList.contains("is-open")) {
          el.voucherModal.hidden = true;
          // 看完並收起兌換券後，自動收掉前兩份、獨留第 3 份立體信封在中央登場
          if (wasOpen && state.revealedGiftStep >= 3 && !switchedToFinalOnce) {
            switchedToFinalOnce = true;
            showGiftView(3, true);
          }
        }
      }, 240);
    }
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
    }, 220);
  }

  function closeLetterModal(immediate = false) {
    if (acceptCloseTimer) {
      clearTimeout(acceptCloseTimer);
      acceptCloseTimer = null;
    }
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
      }, 240);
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
        const delay = /[，。！？、：]/.test(nextChar) ? 58 : 24;
        typewriterTimer = setTimeout(step, delay);
      } else {
        pIdx += 1;
        charIdx = 0;
        if (pIdx < paragraphs.length) {
          currentP = document.createElement("p");
          el.letterBody.appendChild(currentP);
          currentP.appendChild(cursor);
          typewriterTimer = setTimeout(step, 160);
        } else {
          typewriterTimer = setTimeout(step, 100);
        }
      }
    }

    typewriterTimer = setTimeout(step, 140);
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

  if (el.giftTab1) el.giftTab1.addEventListener("click", () => showGiftView(1, true));
  if (el.giftTab2) el.giftTab2.addEventListener("click", () => showGiftView(2, true));
  if (el.giftTab3) el.giftTab3.addEventListener("click", () => showGiftView(3, true));

  el.gift1Card.addEventListener("click", toggleGift1Flip);
  el.gift1Card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleGift1Flip();
    }
  });

  el.gift2Voucher.addEventListener("click", openVoucherModal);
  el.gift2Voucher.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openVoucherModal();
    }
  });

  el.closeVoucherBtn.addEventListener("click", () => closeVoucherModal());
  el.voucherBackdrop.addEventListener("click", () => closeVoucherModal());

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
    if (el.rewardAcceptedNote) el.rewardAcceptedNote.hidden = false;

    // 噴發彩蛋特效與顯示小字後自動關掉信件彈窗
    if (acceptCloseTimer) clearTimeout(acceptCloseTimer);
    const closeDelay = typeof GP.acceptCloseDelayMs === "number" ? GP.acceptCloseDelayMs : 1200;
    acceptCloseTimer = setTimeout(() => {
      acceptCloseTimer = null;
      closeLetterModal();
    }, closeDelay);
  });

  window.addEventListener("resize", resizeCanvases);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", resizeCanvases);
  }

  /* ==========================================================================
     啟動
     ========================================================================== */
  populateConfigContent();
  updateGiftProgressUi();
  resizeCanvases();
  requestAnimationFrame(tick);
})();
