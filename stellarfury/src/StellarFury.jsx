import { useEffect, useRef } from 'react';

export default function StellarFury() {
  // Guard against React.StrictMode double-invocation in dev. The game owns
  // a WebGL context, a webcam stream, an audio context and a RAF loop, so we
  // initialise exactly once per real mount and tear everything down on unmount.
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    // Wait for the CDN globals (THREE, FaceMesh, Camera) to be available.
    // They are loaded synchronously in index.html <head>, but if a network
    // hiccup delays them we poll briefly before initialising.
    let cancelled = false;
    let teardown = () => {};

    const waitForGlobals = () =>
      new Promise((resolve) => {
        const check = () => {
          if (
            typeof window.THREE !== 'undefined' &&
            typeof window.FaceMesh !== 'undefined' &&
            typeof window.Camera !== 'undefined'
          ) {
            resolve();
          } else {
            setTimeout(check, 50);
          }
        };
        check();
      });

    waitForGlobals().then(() => {
      if (cancelled) return;
      teardown = initStellarFury();
    });

    return () => {
      cancelled = true;
      try {
        teardown();
      } catch (e) {
        // best-effort cleanup
      }
      startedRef.current = false;
    };
  }, []);

  return (
    <>
      {/* Game Canvas */}
      <canvas id="game-canvas" />

      {/* Global UI Overlay */}
      <div id="ui-layer">
        <div id="vignette-overlay" />
        <div id="film-grain" />
        <div id="damage-flash" />

        <div id="cockpit-frame">
          <div className="frame-corner tl" /><div className="frame-corner tr" />
          <div className="frame-corner bl" /><div className="frame-corner br" />
          <div className="frame-scanline" />
        </div>

        <div id="hud">
          <div className="glass-panel hud-panel" id="hud-left">
            <div className="panel-label">COMBAT SCORE</div>
            <div id="score-display">0</div>
            <div id="high-score-display">RECORD · 0</div>
          </div>
          <div className="glass-panel hud-panel" id="wave-panel">
            <div className="panel-label">SECTOR WAVE</div>
            <div id="wave-display">01</div>
          </div>
        </div>

        <div id="combo-display" />

        <div className="glass-panel" id="health-container">
          <div className="panel-label health-label">HULL INTEGRITY</div>
          <div id="health-track">
            <div id="health-bar" />
            <div id="health-shine" />
          </div>
        </div>

        <div id="face-warning">PILOT SIGNAL LOST — RECOVERING</div>

        {/* Face Lock HUD */}
        <div className="glass-panel" id="face-lock-panel">
          <div className="panel-label">BIOMETRIC LOCK</div>
          <div className="face-lock-inner">
            <img id="locked-face-img" src="" alt="Locked Pilot" />
            <div id="lock-status">PILOT LOCKED</div>
          </div>
        </div>

        <div className="glass-panel" id="mouth-hud">
          <span className="panel-label">PLASMA CANNON</span>
          <div id="mouth-indicator-wrap">
            <div id="mouth-indicator" />
          </div>
        </div>

        <div id="crosshair">
          <div className="crosshair-ring" />
          <div id="crosshair-h" />
          <div id="crosshair-v" />
          <div className="crosshair-dot" />
        </div>

        <div className="glass-panel" id="webcam-container">
          <div className="panel-label pip-label">OPTICAL FEED</div>
          <div className="pip-frame">
            <video id="webcam-video" autoPlay playsInline />
            <canvas id="webcam-canvas" />
          </div>
        </div>

        <div id="wave-message">WAVE CLEARED</div>
      </div>

      <div id="space-bg" />

      {/* Start Screen & Scanner */}
      <div id="start-screen" className="screen">
        <div className="screen-glass">
          <div className="title-block">
            <div className="title-eyebrow">DEEP SPACE · SECTOR 7G · NEURAL LINK</div>
            <h1 id="start-title">STELLAR FURY</h1>
            <p id="start-desc">Navigate the void with your head · Unleash plasma with your voice</p>
          </div>
          <div id="loading-text">Establishing quantum uplink to cockpit...</div>

          {/* Scanner UI */}
          <div id="scan-ui-container">
            <h2>Pilot Identification Scan</h2>
            <div className="glass-panel scan-glass" id="scan-feed-wrapper">
              <canvas id="scan-canvas" width="400" height="300" />
              <div id="scan-line" />
              <div className="corner-bracket tl" />
              <div className="corner-bracket tr" />
              <div className="corner-bracket bl" />
              <div className="corner-bracket br" />
            </div>
            <div id="scan-status">Scanning...</div>
            <div id="scan-instructions">
              Center your face in frame · Press ENTER to confirm lock
            </div>
          </div>
        </div>
      </div>

      {/* Game Over Screen */}
      <div id="game-over-screen" className="screen">
        <div className="screen-glass gameover-glass">
          <div className="title-eyebrow critical">MISSION STATUS · FAILED</div>
          <h1>Critical Failure</h1>
          <div className="stats-grid">
            <div className="stat-card glass-panel">
              <span className="panel-label">FINAL SCORE</span>
              <span className="stat-value" id="final-score">0</span>
            </div>
            <div className="stat-card glass-panel">
              <span className="panel-label">WAVES SURVIVED</span>
              <span className="stat-value" id="final-wave">0</span>
            </div>
            <div className="stat-card glass-panel highlight">
              <span className="panel-label">PERSONAL BEST</span>
              <span className="stat-value" id="final-best">0</span>
            </div>
          </div>
          <div className="restart">Press R to re-engage</div>
        </div>
      </div>
    </>
  );
}

/* --------------------------------------------------------------------------
 * The original game script, ported verbatim into a function so that React
 * can manage its lifecycle. Returns a teardown function used on unmount.
 * -------------------------------------------------------------------------- */
function initStellarFury() {
  const THREE = window.THREE;
  const FaceMesh = window.FaceMesh;
  const Camera = window.Camera;

  /** ----------------------------------------------------
   *  GLOBAL STATE & FACE LOCK VARIABLES
   * ---------------------------------------------------- */
  let state = 'LOADING'; // LOADING -> SCANNING -> LOCKED -> PLAYING -> GAMEOVER
  let score = 0;
  let wave = 1;

  let health = 100;
  const maxHealth = 100;

  let enemiesAlive = 0;
  let enemiesToSpawn = 0;
  let spawnTimer = 0;
  let waveMsgTimer = 0;

  let calibX = 0.5, calibY = 0.5;
  let targetShipX = 0, targetShipY = 0;
  let lastShotTime = 0;

  const keys = {};

  // Screen shake state
  let shakeTimer = 0;
  let shakeAmplitude = 0;
  const shakeDecay = 0.88;

  // Ship feel
  let shipVelX = 0, shipVelY = 0;
  let smoothedTargetX = 0, smoothedTargetY = 0;
  const SHIP_ACCEL = 48;
  const SHIP_DAMPING = 7.5;
  const HEAD_SMOOTH = 14;
  const HEAD_SENS_X = 95;
  const HEAD_SENS_Y = 62;

  // Mouth fire — continuous stream while open
  const MAR_OPEN = 0.10;
  const FIRE_COOLDOWN = 42;
  let mouthHeldOpen = false;

  // Time effects
  let hitStopTimer = 0;
  let gameTime = 0;
  let thrusterPhase = 0;
  let fireFlashTimer = 0;

  // Combo & scoring
  let combo = 0;
  let comboTimer = 0;
  const COMBO_WINDOW = 2.2;
  let highScore = parseInt(localStorage.getItem('stellarFuryHighScore') || '0', 10);
  let lastHealth = maxHealth;

  // Face Lock Fingerprinting
  let lockedSignature = null;
  let lockedFaceImage = "";
  let lastLockedNosePos = { x: 0.5, y: 0.5 };
  let lockedFaceIndex = -1;
  let consecutiveMatchFails = 0;
  let faceLostTimestamp = 0;

  function distance(a, b) {
    return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + ((a.z || 0) - (b.z || 0)) ** 2);
  }

  function computeFaceSignature(landmarks) {
    const eyeDist = distance(landmarks[33], landmarks[263]);
    return {
      faceHeight: distance(landmarks[10], landmarks[152]) / eyeDist,
      noseTochin: distance(landmarks[1], landmarks[152]) / eyeDist,
      noseToBrow: distance(landmarks[1], landmarks[10]) / eyeDist,
      mouthWidth: distance(landmarks[78], landmarks[308]) / eyeDist,
      leftEyeHeight: distance(landmarks[159], landmarks[145]) / eyeDist,
      faceWidth: distance(landmarks[234], landmarks[454]) / eyeDist,
    };
  }

  function matchLockedFace(allFaceLandmarks, lockedSig) {
    let bestIndex = -1;
    let bestCombinedScore = Infinity;

    for (let i = 0; i < allFaceLandmarks.length; i++) {
      const landmarks = allFaceLandmarks[i];
      const nose = landmarks[1];

      const sig = computeFaceSignature(landmarks);
      let geoScore = 0;
      geoScore += (sig.faceHeight - lockedSig.faceHeight) ** 2;
      geoScore += (sig.noseTochin - lockedSig.noseTochin) ** 2;
      geoScore += (sig.noseToBrow - lockedSig.noseToBrow) ** 2;
      geoScore += (sig.mouthWidth - lockedSig.mouthWidth) ** 2;
      geoScore += (sig.leftEyeHeight - lockedSig.leftEyeHeight) ** 2;
      geoScore += (sig.faceWidth - lockedSig.faceWidth) ** 2;

      const posScore = Math.sqrt(
        (nose.x - lastLockedNosePos.x) ** 2 +
        (nose.y - lastLockedNosePos.y) ** 2
      );

      const indexBonus = (i === lockedFaceIndex) ? -0.02 : 0;

      const combinedScore = (geoScore * 0.3) + (posScore * 0.7) + indexBonus;

      if (combinedScore < bestCombinedScore) {
        bestCombinedScore = combinedScore;
        bestIndex = i;
      }
    }

    if (bestIndex !== -1) {
      const bestNose = allFaceLandmarks[bestIndex][1];
      const bestPosDist = Math.sqrt(
        (bestNose.x - lastLockedNosePos.x) ** 2 +
        (bestNose.y - lastLockedNosePos.y) ** 2
      );

      const bestSig = computeFaceSignature(allFaceLandmarks[bestIndex]);
      let bestGeoScore = 0;
      bestGeoScore += (bestSig.faceHeight - lockedSig.faceHeight) ** 2;
      bestGeoScore += (bestSig.noseTochin - lockedSig.noseTochin) ** 2;
      bestGeoScore += (bestSig.noseToBrow - lockedSig.noseToBrow) ** 2;
      bestGeoScore += (bestSig.mouthWidth - lockedSig.mouthWidth) ** 2;
      bestGeoScore += (bestSig.leftEyeHeight - lockedSig.leftEyeHeight) ** 2;
      bestGeoScore += (bestSig.faceWidth - lockedSig.faceWidth) ** 2;

      if (bestPosDist > 0.25 && bestGeoScore > 0.08) {
        return -1;
      }

      if (bestGeoScore > 0.3) {
        return -1;
      }
    }

    return bestIndex;
  }

  function getBoundingBox(landmarks, width, height, padding = 0.15) {
    let minX = 1, minY = 1, maxX = 0, maxY = 0;
    for (let i = 0; i < landmarks.length; i++) {
      if (landmarks[i].x < minX) minX = landmarks[i].x;
      if (landmarks[i].x > maxX) maxX = landmarks[i].x;
      if (landmarks[i].y < minY) minY = landmarks[i].y;
      if (landmarks[i].y > maxY) maxY = landmarks[i].y;
    }

    let rawW = (maxX - minX) * width;
    let rawH = (maxY - minY) * height;
    let rawCx = (minX + maxX) / 2;
    let visualCx = (1.0 - rawCx) * width;
    let cy = (minY + maxY) / 2 * height;

    let w = rawW * (1 + padding * 2);
    let h = rawH * (1 + padding * 2);

    return { x: visualCx - w / 2, y: cy - h / 2, w: w, h: h };
  }

  function drawTargetBrackets(ctx, bbox, color = '#00aaff') {
    const { x, y, w, h } = bbox;
    const len = Math.min(w, h) * 0.25;
    const pulse = 0.6 + 0.4 * Math.sin(performance.now() * 0.005);

    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y + len); ctx.lineTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + w - len, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + len); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y + h - len); ctx.lineTo(x, y + h); ctx.lineTo(x + len, y + h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + w - len, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - len); ctx.stroke();
    ctx.restore();
  }

  function captureFace(sourceCanvas, bbox) {
    const offCanvas = document.createElement('canvas');
    offCanvas.width = 80;
    offCanvas.height = 80;
    const ctx = offCanvas.getContext('2d');
    ctx.drawImage(sourceCanvas, Math.max(0, bbox.x), Math.max(0, bbox.y), bbox.w, bbox.h, 0, 0, 80, 80);
    return offCanvas.toDataURL('image/png');
  }

  /** ----------------------------------------------------
   *  DOM ELEMENTS
   * ---------------------------------------------------- */
  const scoreEl = document.getElementById('score-display');
  const highScoreEl = document.getElementById('high-score-display');
  const waveEl = document.getElementById('wave-display');
  const healthBar = document.getElementById('health-bar');
  const healthContainer = document.getElementById('health-container');
  const warningEl = document.getElementById('face-warning');
  const mouthIndEl = document.getElementById('mouth-indicator');
  const waveMsgEl = document.getElementById('wave-message');
  const comboEl = document.getElementById('combo-display');
  const damageFlashEl = document.getElementById('damage-flash');
  const crosshairEl = document.getElementById('crosshair');

  const startScreen = document.getElementById('start-screen');
  const loadingText = document.getElementById('loading-text');
  const gameOverScreen = document.getElementById('game-over-screen');

  const scanUiContainer = document.getElementById('scan-ui-container');
  const scanCanvas = document.getElementById('scan-canvas');
  const scanCanvasCtx = scanCanvas.getContext('2d');
  const scanStatus = document.getElementById('scan-status');
  const scanFeedWrapper = document.getElementById('scan-feed-wrapper');
  const scanLine = document.getElementById('scan-line');

  const faceLockPanel = document.getElementById('face-lock-panel');
  const lockedFaceImg = document.getElementById('locked-face-img');
  const lockStatus = document.getElementById('lock-status');
  const webcamContainer = document.getElementById('webcam-container');
  const mouthHud = document.getElementById('mouth-hud');

  /** ----------------------------------------------------
   *  WEB AUDIO — layered space audio engine
   * ---------------------------------------------------- */
  let audioCtx;
  let masterGain, sfxGain, musicGain, ambientGain, engineGain;
  let ambientNodes = null;
  let engineNodes = null;
  let engineTrailTimer = 0;

  function initAudio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0.82;
      masterGain.connect(audioCtx.destination);

      sfxGain = audioCtx.createGain();
      sfxGain.gain.value = 0.95;
      sfxGain.connect(masterGain);

      musicGain = audioCtx.createGain();
      musicGain.gain.value = 0.38;
      musicGain.connect(masterGain);

      ambientGain = audioCtx.createGain();
      ambientGain.gain.value = 0;
      ambientGain.connect(musicGain);

      engineGain = audioCtx.createGain();
      engineGain.gain.value = 0;
      engineGain.connect(musicGain);
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
  }

  function createNoiseBuffer(duration) {
    const bufferSize = Math.floor(audioCtx.sampleRate * duration);
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function startAmbientSpace() {
    if (ambientNodes || !audioCtx) return;
    const t = audioCtx.currentTime;

    const osc1 = audioCtx.createOscillator();
    osc1.type = 'sine'; osc1.frequency.value = 55;
    const osc2 = audioCtx.createOscillator();
    osc2.type = 'sine'; osc2.frequency.value = 82.5;
    const osc3 = audioCtx.createOscillator();
    osc3.type = 'triangle'; osc3.frequency.value = 110;

    const droneGain = audioCtx.createGain();
    droneGain.gain.value = 0.06;

    const noise = audioCtx.createBufferSource();
    noise.buffer = createNoiseBuffer(3);
    noise.loop = true;
    const noiseFilter = audioCtx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 320;
    noiseFilter.Q.value = 0.4;
    const noiseGain = audioCtx.createGain();
    noiseGain.gain.value = 0.025;

    osc1.connect(droneGain);
    osc2.connect(droneGain);
    osc3.connect(droneGain);
    droneGain.connect(ambientGain);
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(ambientGain);

    osc1.start(t); osc2.start(t); osc3.start(t); noise.start(t);
    ambientGain.gain.linearRampToValueAtTime(0.55, t + 2.5);
    ambientNodes = { osc1, osc2, osc3, noise, droneGain, noiseGain };
  }

  function stopAmbientSpace() {
    if (!ambientNodes || !audioCtx) return;
    const t = audioCtx.currentTime;
    ambientGain.gain.linearRampToValueAtTime(0, t + 1);
    setTimeout(() => {
      try {
        ambientNodes.osc1.stop(); ambientNodes.osc2.stop(); ambientNodes.osc3.stop();
        ambientNodes.noise.stop();
      } catch (e) { /* ignore */ }
      ambientNodes = null;
    }, 1100);
  }

  function startEngineHum() {
    if (engineNodes) {
      if (audioCtx) engineGain.gain.linearRampToValueAtTime(0.07, audioCtx.currentTime + 0.6);
      return;
    }
    if (!audioCtx) return;
    const t = audioCtx.currentTime;

    const osc = audioCtx.createOscillator();
    osc.type = 'sawtooth'; osc.frequency.value = 42;
    const osc2 = audioCtx.createOscillator();
    osc2.type = 'sine'; osc2.frequency.value = 63;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 140;
    const filter2 = audioCtx.createBiquadFilter();
    filter2.type = 'highpass'; filter2.frequency.value = 30;

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(filter2);
    filter2.connect(engineGain);

    osc.start(t); osc2.start(t);
    engineGain.gain.linearRampToValueAtTime(0.07, t + 0.8);
    engineNodes = { osc, osc2, filter };
  }

  function stopEngineHum() {
    if (!engineNodes || !audioCtx) return;
    const t = audioCtx.currentTime;
    engineGain.gain.linearRampToValueAtTime(0, t + 0.4);
    const nodes = engineNodes;
    engineNodes = null;
    setTimeout(() => {
      try { nodes.osc.stop(); nodes.osc2.stop(); } catch (e) { /* ignore */ }
    }, 450);
  }

  function updateEngineSound(speed) {
    if (!engineNodes || !audioCtx) return;
    const t = audioCtx.currentTime;
    const norm = Math.min(speed / 25, 1);
    engineNodes.osc.frequency.linearRampToValueAtTime(38 + norm * 35, t + 0.08);
    engineNodes.osc2.frequency.linearRampToValueAtTime(55 + norm * 50, t + 0.08);
    engineNodes.filter.frequency.linearRampToValueAtTime(100 + norm * 180, t + 0.08);
    engineGain.gain.linearRampToValueAtTime(0.05 + norm * 0.09, t + 0.08);
  }

  function playLaser() {
    if (!audioCtx) return;
    const t = audioCtx.currentTime;

    const osc = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 2400; filter.Q.value = 2;

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1400, t);
    osc.frequency.exponentialRampToValueAtTime(280, t + 0.09);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(2200, t);
    osc2.frequency.exponentialRampToValueAtTime(600, t + 0.07);

    gain.gain.setValueAtTime(0.045, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);

    osc.connect(filter); osc2.connect(filter);
    filter.connect(gain); gain.connect(sfxGain);
    osc.start(t); osc2.start(t);
    osc.stop(t + 0.11); osc2.stop(t + 0.11);
  }

  function playExplosion(isLarge = false) {
    if (!audioCtx) return;
    const t = audioCtx.currentTime;
    const duration = isLarge ? 1.2 : 0.55;

    const sub = audioCtx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(isLarge ? 90 : 120, t);
    sub.frequency.exponentialRampToValueAtTime(25, t + duration * 0.6);
    const subGain = audioCtx.createGain();
    subGain.gain.setValueAtTime(isLarge ? 0.35 : 0.18, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    sub.connect(subGain); subGain.connect(sfxGain);
    sub.start(t); sub.stop(t + duration);

    const noise = audioCtx.createBufferSource();
    noise.buffer = createNoiseBuffer(duration);
    const nFilter = audioCtx.createBiquadFilter();
    nFilter.type = 'lowpass';
    nFilter.frequency.setValueAtTime(isLarge ? 900 : 1400, t);
    nFilter.frequency.exponentialRampToValueAtTime(80, t + duration);
    const nGain = audioCtx.createGain();
    nGain.gain.setValueAtTime(isLarge ? 0.28 : 0.14, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    noise.connect(nFilter); nFilter.connect(nGain); nGain.connect(sfxGain);
    noise.start(t);

    const crack = audioCtx.createOscillator();
    crack.type = 'square';
    crack.frequency.setValueAtTime(isLarge ? 180 : 240, t);
    crack.frequency.exponentialRampToValueAtTime(40, t + 0.15);
    const cGain = audioCtx.createGain();
    cGain.gain.setValueAtTime(isLarge ? 0.08 : 0.05, t);
    cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    crack.connect(cGain); cGain.connect(sfxGain);
    crack.start(t); crack.stop(t + 0.22);
  }

  function playHit() {
    if (!audioCtx) return;
    const t = audioCtx.currentTime;

    const osc = audioCtx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, t);
    osc.frequency.exponentialRampToValueAtTime(60, t + 0.25);
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(gain); gain.connect(sfxGain);
    osc.start(t); osc.stop(t + 0.3);

    const alarm = audioCtx.createOscillator();
    alarm.type = 'square';
    alarm.frequency.setValueAtTime(880, t);
    alarm.frequency.setValueAtTime(660, t + 0.08);
    const aGain = audioCtx.createGain();
    aGain.gain.setValueAtTime(0.04, t);
    aGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    alarm.connect(aGain); aGain.connect(sfxGain);
    alarm.start(t); alarm.stop(t + 0.2);
  }

  function playWaveCleared() {
    if (!audioCtx) return;
    const t = audioCtx.currentTime;
    const notes = [523, 659, 784, 1047];
    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      osc.type = 'sine'; osc.frequency.value = freq;
      const gain = audioCtx.createGain();
      const start = t + i * 0.1;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.07, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain); gain.connect(sfxGain);
      osc.start(start); osc.stop(start + 0.4);
    });
  }

  function playLockConfirmed() {
    if (!audioCtx) initAudio();
    const t = audioCtx.currentTime;
    [440, 554, 659, 880].forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      osc.type = 'sine'; osc.frequency.value = freq;
      const gain = audioCtx.createGain();
      const start = t + i * 0.07;
      gain.gain.setValueAtTime(0.09, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.15);
      osc.connect(gain); gain.connect(sfxGain);
      osc.start(start); osc.stop(start + 0.16);
    });
  }

  function playWaveStart() {
    if (!audioCtx) return;
    const t = audioCtx.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = audioCtx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = i % 2 === 0 ? 440 : 330;
      const gain = audioCtx.createGain();
      const start = t + i * 0.18;
      gain.gain.setValueAtTime(0.05, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
      osc.connect(gain); gain.connect(sfxGain);
      osc.start(start); osc.stop(start + 0.15);
    }
  }

  function playCombo() {
    if (!audioCtx) return;
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600 + combo * 60, t);
    osc.frequency.exponentialRampToValueAtTime(1200 + combo * 80, t + 0.12);
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.07, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(gain); gain.connect(sfxGain);
    osc.start(t); osc.stop(t + 0.16);
  }

  /** ----------------------------------------------------
   *  THREE.JS ENGINE SETUP
   * ---------------------------------------------------- */
  const canvas = document.getElementById('game-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x060818, 100, 380);

  const camera3D = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera3D.position.set(0, 5, 20);
  camera3D.lookAt(0, 0, -30);

  const ambientLight = new THREE.AmbientLight(0x1a2040, 0.45);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xaaccff, 1.4);
  dirLight.position.set(30, 40, 20);
  scene.add(dirLight);

  const hemLight = new THREE.HemisphereLight(0x3344aa, 0x080810, 0.4);
  scene.add(hemLight);

  const playerLight = new THREE.PointLight(0x66ccff, 2.0, 40);
  scene.add(playerLight);

  function makeSpaceSkyTexture() {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#010108');
    grad.addColorStop(0.35, '#0a0825');
    grad.addColorStop(0.65, '#120a35');
    grad.addColorStop(1, '#040810');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    const nebColors = [
      ['rgba(80,40,140,0.12)', 200, 150, 180],
      ['rgba(30,80,160,0.10)', 700, 250, 200],
      ['rgba(160,40,100,0.08)', 450, 350, 150],
    ];
    nebColors.forEach(([color, x, y, r]) => {
      const ng = ctx.createRadialGradient(x, y, 0, x, y, r);
      ng.addColorStop(0, color);
      ng.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ng;
      ctx.fillRect(0, 0, 1024, 512);
    });

    for (let i = 0; i < 500; i++) {
      const x = Math.random() * 1024;
      const y = Math.random() * 512;
      const brightness = Math.random();
      const tint = Math.random();
      let r = 255, g = 255, b = 255;
      if (tint < 0.15) { r = 180; g = 200; b = 255; }
      else if (tint < 0.25) { r = 255; g = 220; b = 180; }
      ctx.fillStyle = `rgba(${r},${g},${b},${brightness * 0.9})`;
      ctx.beginPath();
      ctx.arc(x, y, Math.random() * 1.4 + 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    return tex;
  }

  function makeNebulaTexture(r, g, b) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, `rgba(${r},${g},${b},0.22)`);
    grad.addColorStop(0.5, `rgba(${r},${g},${b},0.06)`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }

  // Starfield — two layers only (perf)
  const starCnt = 900;
  const starPos = new Float32Array(starCnt * 3);
  const starColors = new Float32Array(starCnt * 3);
  for (let i = 0; i < starCnt; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 700;
    starPos[i * 3 + 1] = (Math.random() - 0.5) * 700;
    starPos[i * 3 + 2] = (Math.random() - 0.5) * 700;
    const tint = Math.random();
    starColors[i * 3] = tint < 0.2 ? 0.7 : 1;
    starColors[i * 3 + 1] = tint < 0.2 ? 0.85 : 1;
    starColors[i * 3 + 2] = 1;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const starMat = new THREE.PointsMaterial({
    size: 0.45, transparent: true, opacity: 0.88,
    vertexColors: true, sizeAttenuation: true
  });
  const starPoints = new THREE.Points(starGeo, starMat);
  scene.add(starPoints);

  // Starfield — bright foreground stars
  const starCnt2 = 120;
  const starPos2 = new Float32Array(starCnt2 * 3);
  for (let i = 0; i < starCnt2; i++) {
    starPos2[i * 3] = (Math.random() - 0.5) * 500;
    starPos2[i * 3 + 1] = (Math.random() - 0.5) * 500;
    starPos2[i * 3 + 2] = (Math.random() - 0.5) * 500;
  }
  const starGeo2 = new THREE.BufferGeometry();
  starGeo2.setAttribute('position', new THREE.BufferAttribute(starPos2, 3));
  const starMat2 = new THREE.PointsMaterial({
    color: 0xffffff, size: 1.1, transparent: true, opacity: 0.95, sizeAttenuation: true
  });
  const starPoints2 = new THREE.Points(starGeo2, starMat2);
  scene.add(starPoints2);

  // Skybox with nebula texture
  const skyTex = makeSpaceSkyTexture();
  const skyGeo = new THREE.SphereGeometry(350, 24, 16);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide });
  const skybox = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skybox);

  // Nebula sprites — varied colors
  const nebConfigs = [
    { r: 60, g: 40, b: 160, x: -80, y: 30, z: -280, size: 130 },
    { r: 30, g: 80, b: 180, x: 90, y: -20, z: -320, size: 100 },
    { r: 160, g: 40, b: 120, x: 0, y: 50, z: -350, size: 120 },
  ];
  const nebulae = [];
  nebConfigs.forEach((cfg) => {
    const tex = makeNebulaTexture(cfg.r, cfg.g, cfg.b);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.38 });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(cfg.size, cfg.size, 1);
    sprite.position.set(cfg.x, cfg.y, cfg.z);
    scene.add(sprite);
    nebulae.push({ sprite });
  });

  // Distant planet (low-poly)
  const planetGeo = new THREE.SphereGeometry(35, 16, 12);
  const planetMat = new THREE.MeshStandardMaterial({
    color: 0x3344aa, roughness: 0.85, metalness: 0.1,
    emissive: 0x222255
  });
  const planet = new THREE.Mesh(planetGeo, planetMat);
  planet.position.set(180, -60, -320);
  scene.add(planet);

  const planetRingGeo = new THREE.RingGeometry(42, 58, 32);
  const planetRingMat = new THREE.MeshBasicMaterial({
    color: 0x6688cc, transparent: true, opacity: 0.2,
    side: THREE.DoubleSide
  });
  const planetRing = new THREE.Mesh(planetRingGeo, planetRingMat);
  planetRing.position.copy(planet.position);
  planetRing.rotation.x = Math.PI * 0.42;
  scene.add(planetRing);

  const planetLight = new THREE.PointLight(0x4466ff, 0.5, 100);
  planetLight.position.copy(planet.position);
  scene.add(planetLight);

  // Background debris (lightweight)
  const bgAsteroids = [];
  for (let i = 0; i < 12; i++) {
    const radius = 6 + Math.random() * 10;
    const bgGeo = new THREE.IcosahedronGeometry(radius, 0);
    const gray = 0.15 + Math.random() * 0.1;
    const bgMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(gray, gray * 0.95, gray * 1.1),
      roughness: 0.92, metalness: 0.05, flatShading: true
    });
    const bgRock = new THREE.Mesh(bgGeo, bgMat);
    bgRock.position.set((Math.random() - 0.5) * 450, (Math.random() - 0.5) * 250, -180 - Math.random() * 250);
    bgRock.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    bgRock.userData.rotSpeed = new THREE.Vector3(
      (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4);
    bgRock.userData.driftSpeed = (Math.random() - 0.5) * 4;
    scene.add(bgRock);
    bgAsteroids.push(bgRock);
  }

  // Shockwave pool (no runtime alloc)
  const shockGeo = new THREE.RingGeometry(0.2, 0.5, 16);
  const shockPool = [];
  for (let i = 0; i < 5; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x88ccff, transparent: true, opacity: 0.5,
      side: THREE.DoubleSide, depthWrite: false
    });
    const ring = new THREE.Mesh(shockGeo, mat);
    ring.visible = false;
    ring.rotation.x = Math.PI * 0.5;
    scene.add(ring);
    shockPool.push({ mesh: ring, active: false, life: 0, maxLife: 0.4, maxScale: 6 });
  }

  // Game entity arrays
  let asteroids = [];
  let bullets = [];
  let particles = [];
  let explosionLights = [];

  // Player ship
  const playerShip = new THREE.Group();
  const bodyGeo = new THREE.ConeGeometry(0.8, 3, 6);
  bodyGeo.rotateX(Math.PI / 2);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3a3a5a, metalness: 0.7, roughness: 0.3, emissive: 0x0a0a1a });
  const shipBody = new THREE.Mesh(bodyGeo, bodyMat);

  const wingGeo = new THREE.BoxGeometry(4.5, 0.2, 1.2);
  const wingMat = new THREE.MeshStandardMaterial({ color: 0x2a2a4e, metalness: 0.7, roughness: 0.3, emissive: 0x050515 });
  const wings = new THREE.Mesh(wingGeo, wingMat);
  wings.position.set(0, -0.2, 0.5);

  const edgeGeo = new THREE.BoxGeometry(4.5, 0.05, 0.05);
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0x00ddff });
  const leadingEdge = new THREE.Mesh(edgeGeo, edgeMat);
  leadingEdge.position.set(0, 0.1, -0.6);
  wings.add(leadingEdge);

  const podGeo = new THREE.SphereGeometry(0.2);
  const podMat = new THREE.MeshBasicMaterial({ color: 0x00ccff });
  const podL = new THREE.Mesh(podGeo, podMat);
  podL.position.set(-2.25, 0, 0);
  wings.add(podL);

  const podR = new THREE.Mesh(podGeo, podMat);
  podR.position.set(2.25, 0, 0);
  wings.add(podR);

  const finGeo = new THREE.BoxGeometry(0.2, 1.5, 1);
  const fin = new THREE.Mesh(finGeo, wingMat);
  fin.position.set(0, 0.8, 1);

  const thrusterOuterGeo = new THREE.ConeGeometry(0.45, 2.2, 8);
  thrusterOuterGeo.rotateX(-Math.PI / 2);
  const thrusterOuterMat = new THREE.MeshBasicMaterial({ color: 0x2288ff, transparent: true, opacity: 0.7 });
  const thrusterOuter = new THREE.Mesh(thrusterOuterGeo, thrusterOuterMat);
  thrusterOuter.position.set(0, 0, 2);

  const thrusterInnerGeo = new THREE.ConeGeometry(0.25, 1.5, 8);
  thrusterInnerGeo.rotateX(-Math.PI / 2);
  const thrusterInnerMat = new THREE.MeshBasicMaterial({ color: 0xaaddff, transparent: true, opacity: 0.9 });
  const thrusterInner = new THREE.Mesh(thrusterInnerGeo, thrusterInnerMat);
  thrusterInner.position.set(0, 0, 1.8);

  playerShip.add(shipBody);
  playerShip.add(wings);
  playerShip.add(fin);
  playerShip.add(thrusterOuter);
  playerShip.add(thrusterInner);
  scene.add(playerShip);

  /** ----------------------------------------------------
   *  OBJECT POOLS (zero-GC bullets & particles)
   * ---------------------------------------------------- */
  const BULLET_POOL_SIZE = 80;
  const PARTICLE_POOL_SIZE = 90;
  const bulletPool = [];
  const particlePool = [];

  const sharedBulletGeo = new THREE.CylinderGeometry(0.07, 0.07, 5.5, 6);
  sharedBulletGeo.rotateX(Math.PI / 2);

  for (let i = 0; i < BULLET_POOL_SIZE; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x66eeff, transparent: true, opacity: 1
    });
    const bullet = new THREE.Mesh(sharedBulletGeo, mat);
    bullet.visible = false;
    bullet.userData.active = false;
    scene.add(bullet);
    bulletPool.push(bullet);
  }

  const sharedParticleGeo = new THREE.SphereGeometry(0.2, 4, 4);

  for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
    const p = new THREE.Mesh(sharedParticleGeo, mat);
    p.visible = false;
    p.userData.active = false;
    p.velocity = new THREE.Vector3();
    scene.add(p);
    particlePool.push(p);
  }

  function acquireBullet() {
    for (let i = 0; i < bulletPool.length; i++) {
      const b = bulletPool[i];
      if (!b.userData.active) {
        b.userData.active = true;
        b.visible = true;
        b.material.opacity = 1;
        return b;
      }
    }
    return null;
  }

  function releaseBullet(b) {
    b.userData.active = false;
    b.visible = false;
  }

  function releaseAllBullets() {
    for (let i = bullets.length - 1; i >= 0; i--) releaseBullet(bullets[i]);
    bullets.length = 0;
  }

  function acquireParticle() {
    for (let i = 0; i < particlePool.length; i++) {
      const p = particlePool[i];
      if (!p.userData.active) {
        p.userData.active = true;
        p.visible = true;
        p.material.opacity = 1;
        return p;
      }
    }
    return null;
  }

  function releaseParticle(p) {
    p.userData.active = false;
    p.visible = false;
  }

  function releaseAllParticles() {
    for (let i = particles.length - 1; i >= 0; i--) releaseParticle(particles[i]);
    particles.length = 0;
  }

  function getShakeOffset(t, amp) {
    return {
      x: (Math.sin(t * 47.3) * 0.55 + Math.sin(t * 83.1) * 0.45) * amp,
      y: (Math.sin(t * 53.7) * 0.55 + Math.sin(t * 91.2) * 0.45) * amp
    };
  }

  function spawnShockwave(pos, scale = 1) {
    for (let i = 0; i < shockPool.length; i++) {
      const sw = shockPool[i];
      if (!sw.active) {
        sw.active = true;
        sw.mesh.visible = true;
        sw.mesh.position.copy(pos);
        sw.mesh.scale.setScalar(0.1);
        sw.life = 0.4;
        sw.maxLife = 0.4;
        sw.maxScale = 5 * scale;
        sw.mesh.material.opacity = 0.5;
        return;
      }
    }
  }

  function spawnEngineTrail() {
    if (particles.length > 60) return;
    const p = acquireParticle();
    if (!p) return;
    const t = Math.random();
    p.material.color.setHex(t > 0.5 ? 0x4488ff : 0xff8844);
    p.scale.setScalar(0.3 + Math.random() * 0.4);
    p.position.copy(playerShip.position);
    p.position.z += 2.2 + Math.random();
    p.position.x += (Math.random() - 0.5) * 0.4;
    p.velocity.set(
      (Math.random() - 0.5) * 2,
      (Math.random() - 0.5) * 2,
      8 + Math.random() * 12
    );
    p.material.opacity = 0.7;
    particles.push(p);
  }

  function spawnMuzzleFlash() {
    /* skipped — too many particles at fire rate */
  }

  function showScorePopup(points, worldPos) {
    const popup = document.createElement('div');
    popup.className = combo > 1 ? 'score-popup combo' : 'score-popup';
    popup.textContent = combo > 1 ? `+${points} ×${combo}` : `+${points}`;
    const x = 50 + (worldPos.x / 40) * 28;
    const y = 46 - (worldPos.y / 24) * 18;
    popup.style.left = `${Math.max(8, Math.min(92, x))}%`;
    popup.style.top = `${Math.max(18, Math.min(78, y))}%`;
    document.getElementById('ui-layer').appendChild(popup);
    setTimeout(() => popup.remove(), 1100);
  }

  function updateComboDisplay() {
    if (combo >= 2 && comboTimer > 0) {
      comboEl.textContent = `${combo}× CHAIN`;
      comboEl.classList.add('active');
    } else {
      comboEl.classList.remove('active');
    }
  }

  highScoreEl.innerText = `RECORD · ${highScore.toLocaleString()}`;

  /** ----------------------------------------------------
   *  GAMEPLAY LOGIC
   * ---------------------------------------------------- */
  function startCalibration() {
    state = 'SCANNING';
    loadingText.style.display = 'none';
    document.getElementById('start-title').style.display = 'block';
    document.getElementById('start-desc').style.display = 'block';

    scanStatus.innerText = "Initializing biometrics...";
    scanStatus.style.color = '#00aaff';
    scanFeedWrapper.style.borderColor = '#00aaff';
    scanFeedWrapper.style.boxShadow = '0 0 20px rgba(0,170,255,0.3)';
    scanLine.style.display = 'block';

    startScreen.style.display = 'flex';

    scanUiContainer.style.display = 'flex';
  }

  function lockFaceAndStartGame(landmarks, imageCanvas) {
    if (state !== 'SCANNING') return;

    lockedSignature = computeFaceSignature(landmarks);

    const nose = landmarks[1];
    lastLockedNosePos = { x: nose.x, y: nose.y };
    lockedFaceIndex = -1;
    consecutiveMatchFails = 0;

    const bbox = getBoundingBox(landmarks, imageCanvas.width, imageCanvas.height, 0.15);

    lockedFaceImage = captureFace(imageCanvas, bbox);
    lockedFaceImg.src = lockedFaceImage;

    playLockConfirmed();

    scanStatus.innerText = "Pilot confirmed";
    scanStatus.style.color = '#00ff88';
    scanFeedWrapper.style.borderColor = '#00ff88';
    scanFeedWrapper.style.boxShadow = '0 0 20px rgba(0,255,136,0.5)';
    scanLine.style.display = 'none';

    state = 'LOCKED';

    setTimeout(() => {
      startScreen.classList.add('fade-out');
      setTimeout(() => {
        startScreen.classList.remove('fade-out');
        startGame();
      }, 500);
    }, 800);
  }

  function startGame() {
    initAudio();
    startAmbientSpace();
    startEngineHum();
    state = 'PLAYING';
    startScreen.style.display = 'none';
    gameOverScreen.style.display = 'none';

    webcamContainer.style.display = 'block';
    faceLockPanel.style.display = 'flex';
    mouthHud.style.display = 'flex';

    score = 0;
    wave = 1;
    health = maxHealth;
    updateHUD();

    asteroids.forEach(a => scene.remove(a));
    releaseAllBullets();
    releaseAllParticles();
    explosionLights.forEach(l => scene.remove(l.light));
    shockPool.forEach(sw => {
      sw.active = false;
      sw.mesh.visible = false;
    });
    asteroids = [];
    explosionLights = [];

    playerShip.position.set(0, 0, 0);
    targetShipX = 0;
    targetShipY = 0;
    smoothedTargetX = 0;
    smoothedTargetY = 0;
    shipVelX = 0;
    shipVelY = 0;
    combo = 0;
    comboTimer = 0;
    lastHealth = maxHealth;
    mouthHeldOpen = false;
    shakeAmplitude = 0;
    hitStopTimer = 0;
    updateComboDisplay();

    thrusterOuter.visible = true;
    thrusterInner.visible = true;

    spawnWave();
  }

  function gameOver() {
    state = 'GAMEOVER';
    stopAmbientSpace();
    stopEngineHum();
    if (score > highScore) {
      highScore = score;
      localStorage.setItem('stellarFuryHighScore', String(highScore));
      highScoreEl.innerText = `RECORD · ${highScore.toLocaleString()}`;
    }
    gameOverScreen.style.display = 'flex';
    document.getElementById('final-score').innerText = score.toLocaleString();
    document.getElementById('final-wave').innerText = String(wave).padStart(2, '0');
    document.getElementById('final-best').innerText = highScore.toLocaleString();
    faceLockPanel.style.display = 'none';
    mouthHud.style.display = 'none';
    webcamContainer.style.display = 'none';
    comboEl.classList.remove('active');
    thrusterOuter.visible = false;
    thrusterInner.visible = false;
    hitStopTimer = 0.12;
    playExplosion(true);
  }

  function updateHUD() {
    scoreEl.innerText = score.toLocaleString();
    healthBar.style.width = Math.max(0, health) + '%';

    const hpRatio = health / maxHealth;
    if (hpRatio > 0.5) {
      healthBar.style.background = 'linear-gradient(90deg, #34d399 0%, #6ee7b7 45%, #8ecae6 100%)';
      healthBar.style.boxShadow = '0 0 12px rgba(110, 231, 183, 0.4)';
      healthContainer.classList.remove('critical');
    } else if (hpRatio > 0.25) {
      healthBar.style.background = 'linear-gradient(90deg, #fbbf24 0%, #f59e0b 100%)';
      healthBar.style.boxShadow = '0 0 12px rgba(251, 191, 36, 0.35)';
      healthContainer.classList.remove('critical');
    } else {
      healthBar.style.background = 'linear-gradient(90deg, #f87171 0%, #ef4444 100%)';
      healthBar.style.boxShadow = '0 0 14px rgba(248, 113, 113, 0.45)';
      healthContainer.classList.add('critical');
    }

    if (health < lastHealth) {
      damageFlashEl.classList.add('active');
      setTimeout(() => damageFlashEl.classList.remove('active'), 120);
    }
    lastHealth = health;
  }

  function showWaveMessage(msg) {
    waveMsgEl.innerText = msg;
    waveMsgEl.classList.remove('show');
    void waveMsgEl.offsetWidth;
    waveMsgEl.classList.add('show');
    waveMsgTimer = 2.2;
  }

  function spawnWave() {
    waveEl.innerText = String(wave).padStart(2, '0');
    if (wave % 5 === 0) {
      enemiesToSpawn = 1;
      showWaveMessage(`HOSTILE WAVE ${String(wave).padStart(2, '0')}`);
    } else {
      enemiesToSpawn = 5 + wave * 3;
      showWaveMessage(`SECTOR ${String(wave).padStart(2, '0')}`);
    }
    spawnTimer = 2.0;
    playWaveStart();
  }

  function fireBullet() {
    const now = performance.now();
    if (now - lastShotTime < FIRE_COOLDOWN) return;
    lastShotTime = now;

    const bullet = acquireBullet();
    if (!bullet) return;

    bullet.position.copy(playerShip.position);
    bullet.position.z -= 2;
    bullets.push(bullet);

    fireFlashTimer = 0.06;
    crosshairEl.classList.add('fire');
    mouthIndEl.classList.add('firing');
    leadingEdge.material.color.setHex(0xffffff);

    if (!fireBullet.shotCount) fireBullet.shotCount = 0;
    fireBullet.shotCount++;
    if (fireBullet.shotCount % 2 === 0) playLaser();
  }

  function spawnParticles(pos, count, spread = 20) {
    if (particles.length > 50) return;
    const capped = Math.min(count, 16);
    for (let i = 0; i < capped; i++) {
      const p = acquireParticle();
      if (!p) break;
      const roll = Math.random();
      if (roll < 0.35) p.material.color.setHex(0xff6633);
      else if (roll < 0.65) p.material.color.setHex(0xffaa44);
      else if (roll < 0.85) p.material.color.setHex(0x888899);
      else p.material.color.setHex(0x66ccff);
      p.scale.setScalar(0.5 + Math.random() * 1.2);
      p.position.copy(pos);
      p.position.x += (Math.random() - 0.5) * 2;
      p.position.y += (Math.random() - 0.5) * 2;
      p.velocity.set(
        (Math.random() - 0.5) * spread,
        (Math.random() - 0.5) * spread,
        (Math.random() - 0.5) * spread * 0.6
      );
      p.material.opacity = 1;
      particles.push(p);
    }
  }

  function spawnExplosionLight(pos, intensity = 3) {
    if (explosionLights.length >= 5) return;
    const light = new THREE.PointLight(0xff6622, intensity, 22);
    light.position.copy(pos);
    scene.add(light);
    explosionLights.push({ light, life: 0.3, maxLife: 0.3 });
  }

  function spawnAsteroid(sizeGroup, startPos = null) {
    let radius = 1;
    let hp = 1;
    let scoreValue = 10;
    let color = 0x888888;
    let emissive = 0x111122;

    if (sizeGroup === 'M') { radius = 2.5; hp = 2; scoreValue = 25; color = 0x777777; }
    else if (sizeGroup === 'L') { radius = 4; hp = 3; scoreValue = 50; color = 0x666666; }
    else if (sizeGroup === 'B') { radius = 12; hp = 15 + wave * 2; scoreValue = 500; color = 0x555555; emissive = 0x002255; }

    const geo = new THREE.IcosahedronGeometry(radius, 2);
    const posAttr = geo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      posAttr.setXYZ(i, posAttr.getX(i) * (1 + (Math.random() - 0.5) * 0.4),
        posAttr.getY(i) * (1 + (Math.random() - 0.5) * 0.4),
        posAttr.getZ(i) * (1 + (Math.random() - 0.5) * 0.4));
    }
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: sizeGroup === 'B' ? 0.85 : 0.75,
      metalness: sizeGroup === 'B' ? 0.1 : 0.15,
      flatShading: true,
      emissive
    });
    const mesh = new THREE.Mesh(geo, mat);

    if (startPos) {
      mesh.position.copy(startPos);
      mesh.position.x += (Math.random() - 0.5) * 5;
      mesh.position.y += (Math.random() - 0.5) * 5;
    } else {
      mesh.position.set((Math.random() - 0.5) * 50, (Math.random() - 0.5) * 30, -200 - Math.random() * 50);
    }

    mesh.radius = radius;
    mesh.hp = Math.floor(hp * (1 + wave * 0.05));
    mesh.scoreValue = scoreValue;
    mesh.sizeGroup = sizeGroup;

    const speedBase = Math.min(60, 20 + wave * 2);
    mesh.speedZ = speedBase + Math.random() * 10;
    mesh.speedX = (Math.random() - 0.5) * (wave > 3 ? 15 : 5);
    mesh.speedY = (Math.random() - 0.5) * (wave > 3 ? 15 : 5);

    mesh.rotX = (Math.random() - 0.5) * 3;
    mesh.rotY = (Math.random() - 0.5) * 3;
    mesh.userData.baseEmissive = emissive;
    mesh.userData.flashTimer = 0;

    scene.add(mesh);
    asteroids.push(mesh);
    return mesh;
  }

  function destroyAsteroid(index, awardScore = true) {
    const a = asteroids[index];
    playExplosion(a.sizeGroup === 'B' || a.sizeGroup === 'L');
    spawnParticles(a.position, a.radius * 3, a.sizeGroup === 'B' ? 40 : 25);
    spawnExplosionLight(a.position, a.sizeGroup === 'B' ? 5 : 3);
    spawnShockwave(a.position, a.sizeGroup === 'B' ? 2.5 : a.sizeGroup === 'L' ? 1.5 : 1);

    if (awardScore) {
      if (comboTimer > 0) combo++;
      else combo = 1;
      comboTimer = COMBO_WINDOW;
      if (combo >= 3) playCombo();
      updateComboDisplay();

      const pts = Math.floor(a.scoreValue * Math.min(combo, 8));
      score += pts;
      showScorePopup(pts, a.position);
      scoreEl.classList.add('punch');
      setTimeout(() => scoreEl.classList.remove('punch'), 150);
      updateHUD();
    }

    if (a.sizeGroup === 'L') {
      spawnAsteroid('M', a.position.clone());
      spawnAsteroid('M', a.position.clone());
      enemiesAlive += 2;
    } else if (a.sizeGroup === 'B') {
      const count = 12;
      for (let k = 0; k < count; k++) {
        const ast = spawnAsteroid('S', a.position.clone());
        const angle = (k / count) * Math.PI * 2;
        ast.speedX = Math.cos(angle) * 40;
        ast.speedY = Math.sin(angle) * 40;
        ast.speedZ = 20;
      }
      enemiesAlive += count;
    }

    scene.remove(a);
    asteroids.splice(index, 1);
    enemiesAlive--;
  }

  function applyDamage(dmg) {
    health -= dmg;
    updateHUD();
    playHit();

    shakeTimer = 0.28;
    shakeAmplitude = 0.55;
    hitStopTimer = 0.07;
    combo = 0;
    comboTimer = 0;
    updateComboDisplay();

    warningEl.innerText = "Hull integrity compromised";
    warningEl.style.display = "block";
    setTimeout(() => { if (state === 'PLAYING') warningEl.style.display = "none"; }, 400);

    if (health <= 0) gameOver();
  }

  /** ----------------------------------------------------
   *  MEDIAPIPE FACE MESH & CONTROLS
   * ---------------------------------------------------- */
  const videoEl = document.getElementById('webcam-video');
  const wcCanvas = document.getElementById('webcam-canvas');
  const wcCtx = wcCanvas.getContext('2d');

  function getMAR(landmarks) {
    const topLip = landmarks[13], botLip = landmarks[14];
    const h = Math.hypot(topLip.x - botLip.x, topLip.y - botLip.y);
    const leftCorner = landmarks[78], rightCorner = landmarks[308];
    const w = Math.hypot(leftCorner.x - rightCorner.x, leftCorner.y - rightCorner.y);
    return w === 0 ? 0 : h / w;
  }

  const faceMesh = new FaceMesh({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`
  });

  faceMesh.setOptions({
    maxNumFaces: 4,
    refineLandmarks: true,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5
  });

  faceMesh.onResults((results) => {
    if (state === 'LOADING') startCalibration();

    wcCanvas.width = videoEl.videoWidth;
    wcCanvas.height = videoEl.videoHeight;

    wcCtx.save();
    wcCtx.clearRect(0, 0, wcCanvas.width, wcCanvas.height);
    wcCtx.scale(-1, 1);
    wcCtx.translate(-wcCanvas.width, 0);

    if (state === 'SCANNING') {
      scanCanvas.width = videoEl.videoWidth;
      scanCanvas.height = videoEl.videoHeight;
      scanCanvasCtx.save();
      scanCanvasCtx.clearRect(0, 0, scanCanvas.width, scanCanvas.height);
      scanCanvasCtx.scale(-1, 1);
      scanCanvasCtx.translate(-scanCanvas.width, 0);
      scanCanvasCtx.drawImage(results.image, 0, 0, scanCanvas.width, scanCanvas.height);

      if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
        scanStatus.innerText = "Face detected — press ENTER to lock";

        let targetIndex = 0;
        if (results.multiFaceLandmarks.length > 1) {
          document.getElementById('scan-instructions').innerText = "Multiple faces detected — closest subject will be locked";
          let maxBoxArea = 0;
          for (let i = 0; i < results.multiFaceLandmarks.length; i++) {
            const b = getBoundingBox(results.multiFaceLandmarks[i], scanCanvas.width, scanCanvas.height, 0);
            if (b.w * b.h > maxBoxArea) {
              maxBoxArea = b.w * b.h;
              targetIndex = i;
            }
          }
        } else {
          document.getElementById('scan-instructions').innerText = "Center your face in frame · Press ENTER to confirm lock";
        }

        const primaryLandmarks = results.multiFaceLandmarks[targetIndex];
        const bbox = getBoundingBox(primaryLandmarks, scanCanvas.width, scanCanvas.height, 0.15);
        drawTargetBrackets(scanCanvasCtx, bbox, '#00aaff');

        if (tryLockFace || keys['Enter']) {
          tryLockFace = false;
          const nose = primaryLandmarks[1];
          calibX = nose.x;
          calibY = nose.y;
          lockFaceAndStartGame(primaryLandmarks, scanCanvas);
        }
      } else {
        scanStatus.innerText = "No face detected";
      }
      scanCanvasCtx.restore();
    }

    wcCtx.drawImage(results.image, 0, 0, wcCanvas.width, wcCanvas.height);

    if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
      let activeLandmarks = null;

      if (state === 'PLAYING' || state === 'PAUSED') {
        const matchIdx = matchLockedFace(results.multiFaceLandmarks, lockedSignature);
        if (matchIdx !== -1) {
          activeLandmarks = results.multiFaceLandmarks[matchIdx];

          if (state === 'PAUSED') state = 'PLAYING';

          faceLockPanel.style.borderColor = "#00ff88";
          lockedFaceImg.style.borderColor = "#00ff88";
          lockStatus.innerText = "PILOT LOCKED";
          lockStatus.style.color = "#6ee7b7";
          warningEl.style.display = 'none';
          faceLostTimestamp = 0;

          const trackedNose = activeLandmarks[1];
          lastLockedNosePos.x = trackedNose.x;
          lastLockedNosePos.y = trackedNose.y;
          lockedFaceIndex = matchIdx;
          consecutiveMatchFails = 0;

          const currentSig = computeFaceSignature(activeLandmarks);
          const adaptRate = 0.05;
          lockedSignature.faceHeight += (currentSig.faceHeight - lockedSignature.faceHeight) * adaptRate;
          lockedSignature.noseTochin += (currentSig.noseTochin - lockedSignature.noseTochin) * adaptRate;
          lockedSignature.noseToBrow += (currentSig.noseToBrow - lockedSignature.noseToBrow) * adaptRate;
          lockedSignature.mouthWidth += (currentSig.mouthWidth - lockedSignature.mouthWidth) * adaptRate;
          lockedSignature.leftEyeHeight += (currentSig.leftEyeHeight - lockedSignature.leftEyeHeight) * adaptRate;
          lockedSignature.faceWidth += (currentSig.faceWidth - lockedSignature.faceWidth) * adaptRate;
        } else {
          consecutiveMatchFails++;
          if (consecutiveMatchFails > 5) {
            handleFaceLost();
          }
        }
      } else if (state === 'SCANNING' || state === 'CALIBRATING') {
        activeLandmarks = results.multiFaceLandmarks[0];
      }

      if (activeLandmarks && (state === 'PLAYING' || state === 'PAUSED')) {
        const nose = activeLandmarks[1];

        wcCtx.fillStyle = '#0ff';
        wcCtx.beginPath();
        wcCtx.arc(nose.x * wcCanvas.width, nose.y * wcCanvas.height, 4, 0, 2 * Math.PI);
        wcCtx.fill();

        let dx = nose.x - calibX;
        let dy = nose.y - calibY;

        targetShipX = -dx * HEAD_SENS_X;
        targetShipY = -dy * HEAD_SENS_Y;

        targetShipX = Math.max(-20, Math.min(20, targetShipX));
        targetShipY = Math.max(-12, Math.min(12, targetShipY));

        const mar = getMAR(activeLandmarks);
        mouthHeldOpen = mar > MAR_OPEN;
        if (mouthHeldOpen) {
          mouthIndEl.style.background = '#00ccff';
          mouthIndEl.style.boxShadow = '0 0 15px #00ccff';
        } else {
          mouthIndEl.style.background = '#002244';
          mouthIndEl.style.boxShadow = '0 0 5px #000';
        }
      } else if ((state === 'PLAYING' || state === 'PAUSED') && !activeLandmarks && consecutiveMatchFails > 5) {
        handleFaceLost();
      } else if (activeLandmarks && state === 'CALIBRATING') {
        const nose = activeLandmarks[1];
        if (tryLockFace || keys['Enter']) {
          tryLockFace = false;
          calibX = nose.x;
          calibY = nose.y;
          startGame();
        }
      }
    } else {
      if (state === 'PLAYING' || state === 'PAUSED') {
        mouthHeldOpen = false;
        consecutiveMatchFails++;
        if (consecutiveMatchFails > 5) {
          handleFaceLost();
        }
      }
    }
    wcCtx.restore();
  });

  function handleFaceLost() {
    mouthHeldOpen = false;
    if (!faceLostTimestamp) faceLostTimestamp = performance.now();

    faceLockPanel.style.borderColor = "#ffcc00";
    lockedFaceImg.style.borderColor = "#ffcc00";
    lockStatus.innerText = "Searching...";
    lockStatus.style.color = "#fcd34d";

    if (performance.now() - faceLostTimestamp > 500) {
      if (state === 'PLAYING') state = 'PAUSED';
      warningEl.innerText = "Pilot signal lost — paused";
      warningEl.style.display = 'block';
    }

    if (performance.now() - faceLostTimestamp > 2000) {
      lockedFaceImg.style.borderColor = "#ff0000";
      lockStatus.innerText = "Signal lost";
      lockStatus.style.color = "#f87171";
    }
  }

  // Init camera
  const camera = new Camera(videoEl, {
    onFrame: async () => {
      if (state !== 'GAMEOVER') await faceMesh.send({ image: videoEl });
    },
    width: 320, height: 240
  });
  camera.start();

  /** ----------------------------------------------------
   *  KEYBOARD EVENTS
   * ---------------------------------------------------- */
  let tryLockFace = false;

  const onKeyDown = (e) => {
    keys[e.key] = true;
    if (e.key === 'Enter') {
      tryLockFace = true;
    }
    if (e.key === 'r' || e.key === 'R') {
      if (state === 'GAMEOVER') {
        gameOverScreen.style.display = 'none';
        startScreen.style.display = 'flex';
        startCalibration();
      }
    }
  };
  const onKeyUp = (e) => { keys[e.key] = false; };
  const onResize = () => {
    camera3D.aspect = window.innerWidth / window.innerHeight;
    camera3D.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', onResize);

  const onVisibilityChange = () => {
    if (document.hidden && state === 'PLAYING') {
      state = 'PAUSED';
      warningEl.innerText = 'Paused — tab hidden';
      warningEl.style.display = 'block';
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  /** ----------------------------------------------------
   *  GAME ENGINE LOOP
   * ---------------------------------------------------- */
  let lastTime = 0;
  let rafId = 0;
  let running = true;

  function animate(time) {
    if (!running) return;
    rafId = requestAnimationFrame(animate);
    const rawDt = Math.min((time - lastTime) / 1000, 0.1);
    lastTime = time;

    let timeScale = 1;
    if (hitStopTimer > 0) {
      hitStopTimer -= rawDt;
      timeScale = 0.18;
    }
    const dt = rawDt * timeScale;
    gameTime += rawDt;
    thrusterPhase += rawDt * 12;

    const scrollSpeed = state === 'PLAYING' ? 32 + Math.hypot(shipVelX, shipVelY) * 0.5 : 14;
    starPoints.position.z += scrollSpeed * dt;
    if (starPoints.position.z > 200) starPoints.position.z -= 400;
    starPoints2.position.z += scrollSpeed * 1.3 * dt;
    if (starPoints2.position.z > 200) starPoints2.position.z -= 400;

    planet.rotation.y += rawDt * 0.03;

    for (let i = 0; i < shockPool.length; i++) {
      const sw = shockPool[i];
      if (!sw.active) continue;
      sw.life -= dt;
      const prog = 1 - sw.life / sw.maxLife;
      sw.mesh.scale.setScalar(0.1 + prog * sw.maxScale);
      sw.mesh.material.opacity = 0.5 * (1 - prog);
      if (sw.life <= 0) {
        sw.active = false;
        sw.mesh.visible = false;
      }
    }

    if (comboTimer > 0) {
      comboTimer -= rawDt;
      if (comboTimer <= 0) {
        combo = 0;
        updateComboDisplay();
      }
    }

    if (crosshairEl && state === 'PLAYING' && (Math.floor(gameTime * 20) % 2 === 0)) {
      const pulse = 0.65 + 0.35 * Math.sin(gameTime * 3.5);
      crosshairEl.style.opacity = pulse;
      const leadX = shipVelX * 0.8;
      const leadY = shipVelY * 0.6;
      crosshairEl.style.marginLeft = `${leadX}px`;
      crosshairEl.style.marginTop = `${-leadY}px`;
      if (fireFlashTimer > 0) {
        fireFlashTimer -= rawDt;
      } else {
        crosshairEl.classList.remove('fire');
        mouthIndEl.classList.remove('firing');
        leadingEdge.material.color.setHex(0x00ddff);
      }
    }

    for (let i = 0; i < bgAsteroids.length; i++) {
      const bgA = bgAsteroids[i];
      bgA.rotation.x += bgA.userData.rotSpeed.x * dt;
      bgA.rotation.y += bgA.userData.rotSpeed.y * dt;
      bgA.rotation.z += bgA.userData.rotSpeed.z * dt;
      bgA.position.x += bgA.userData.driftSpeed * dt;
    }

    if (state === 'PLAYING') {
      if (keys['w'] || keys['ArrowUp']) targetShipY += 28 * dt;
      if (keys['s'] || keys['ArrowDown']) targetShipY -= 28 * dt;
      if (keys['a'] || keys['ArrowLeft']) targetShipX -= 28 * dt;
      if (keys['d'] || keys['ArrowRight']) targetShipX += 28 * dt;
      if (keys[' '] || mouthHeldOpen) fireBullet();

      targetShipX = Math.max(-20, Math.min(20, targetShipX));
      targetShipY = Math.max(-12, Math.min(12, targetShipY));

      smoothedTargetX += (targetShipX - smoothedTargetX) * HEAD_SMOOTH * rawDt;
      smoothedTargetY += (targetShipY - smoothedTargetY) * HEAD_SMOOTH * rawDt;

      const dx = smoothedTargetX - playerShip.position.x;
      const dy = smoothedTargetY - playerShip.position.y;
      shipVelX += dx * SHIP_ACCEL * dt;
      shipVelY += dy * SHIP_ACCEL * dt;
      const damp = Math.exp(-SHIP_DAMPING * dt);
      shipVelX *= damp;
      shipVelY *= damp;
      playerShip.position.x += shipVelX * dt;
      playerShip.position.y += shipVelY * dt;

      playerShip.rotation.z = -shipVelX * 0.04;
      playerShip.rotation.x = shipVelY * 0.025;

      playerLight.position.copy(playerShip.position);
      playerLight.intensity = 2.5 + Math.sin(thrusterPhase) * 0.4;

      updateEngineSound(Math.hypot(shipVelX, shipVelY));
      engineTrailTimer -= rawDt;
      if (engineTrailTimer <= 0 && particles.length < 40) {
        spawnEngineTrail();
        engineTrailTimer = 0.09;
      }

      const fOuter = 1 + Math.sin(thrusterPhase * 1.3) * 0.1 + Math.sin(thrusterPhase * 2.7) * 0.06;
      const fInner = 1 + Math.sin(thrusterPhase * 1.8) * 0.12 + Math.sin(thrusterPhase * 3.1) * 0.07;
      thrusterOuter.scale.set(fOuter, fOuter * 1.2, fOuter);
      thrusterInner.scale.set(fInner, fInner * 1.2, fInner);
      thrusterOuter.material.opacity = 0.7 + Math.sin(thrusterPhase * 2) * 0.1;
      thrusterInner.material.opacity = 0.85 + Math.sin(thrusterPhase * 2.5) * 0.08;

      if (waveMsgTimer > 0) {
        waveMsgTimer -= rawDt;
        if (waveMsgTimer <= 0) waveMsgEl.classList.remove('show');
      }

      if (enemiesToSpawn > 0) {
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          let type = 'S';
          if (wave % 5 === 0) type = 'B';
          else {
            const r = Math.random();
            if (r < 0.15) type = 'L';
            else if (r < 0.4) type = 'M';
          }
          spawnAsteroid(type);
          enemiesToSpawn--;
          enemiesAlive++;

          if (wave % 5 === 0) spawnTimer = 999;
          else spawnTimer = Math.max(0.35, 1.8 - wave * 0.08);
        }
      } else if (enemiesAlive <= 0) {
        playWaveCleared();
        wave++;
        spawnWave();
      }

      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.position.z -= 180 * dt;
        if (b.position.z < -300) {
          releaseBullet(b);
          bullets.splice(i, 1);
        }
      }

      for (let i = asteroids.length - 1; i >= 0; i--) {
        const a = asteroids[i];
        a.position.z += a.speedZ * dt;
        a.position.x += a.speedX * dt;
        a.position.y += a.speedY * dt;
        a.rotation.x += a.rotX * dt;
        a.rotation.y += a.rotY * dt;

        if (a.userData.flashTimer > 0) {
          a.userData.flashTimer -= dt;
          a.material.emissive.setHex(0x0066aa);
        } else {
          a.material.emissive.setHex(a.userData.baseEmissive);
        }

        if (a.position.distanceTo(playerShip.position) < (a.radius + 1.2)) {
          applyDamage(20);
          destroyAsteroid(i, false);
          continue;
        }

        if (a.position.z > 20) {
          scene.remove(a);
          asteroids.splice(i, 1);
          enemiesAlive--;
          continue;
        }

        for (let j = bullets.length - 1; j >= 0; j--) {
          const b = bullets[j];
          if (a.position.distanceTo(b.position) < (a.radius + 1.0)) {
            releaseBullet(b);
            bullets.splice(j, 1);

            a.hp--;
            a.userData.flashTimer = 0.1;
            playHit();

            if (a.hp <= 0) {
              destroyAsteroid(i);
              break;
            }
          }
        }
      }

      const targetCamX = playerShip.position.x * 0.45;
      const targetCamY = playerShip.position.y + 5.5;

      let shakeOffsetX = 0;
      let shakeOffsetY = 0;
      if (shakeTimer > 0) {
        shakeTimer -= rawDt;
        shakeAmplitude *= Math.pow(shakeDecay, rawDt * 60);
        const shake = getShakeOffset(gameTime, shakeAmplitude);
        shakeOffsetX = shake.x;
        shakeOffsetY = shake.y;
      }

      camera3D.position.x += (targetCamX - camera3D.position.x) * 3.2 * dt;
      camera3D.position.y += (targetCamY - camera3D.position.y) * 3.2 * dt;
      camera3D.position.x += shakeOffsetX;
      camera3D.position.y += shakeOffsetY;
      camera3D.lookAt(
        playerShip.position.x * 0.25 + shipVelX * 0.08,
        playerShip.position.y * 0.25 + shipVelY * 0.05,
        playerShip.position.z - 30
      );
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.position.addScaledVector(p.velocity, dt);
      p.velocity.multiplyScalar(0.96);
      p.material.opacity -= 1.8 * dt;
      if (p.material.opacity <= 0) {
        releaseParticle(p);
        particles.splice(i, 1);
      }
    }

    for (let i = explosionLights.length - 1; i >= 0; i--) {
      const ext = explosionLights[i];
      ext.life -= dt;
      ext.light.intensity = (ext.life / ext.maxLife) * 3;
      if (ext.life <= 0) {
        scene.remove(ext.light);
        explosionLights.splice(i, 1);
      }
    }

    renderer.render(scene, camera3D);
  }

  rafId = requestAnimationFrame(animate);

  // Cleanup: invoked when the React component unmounts (e.g. dev HMR reload).
  return () => {
    running = false;
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    try { camera.stop && camera.stop(); } catch (e) { /* ignore */ }
    try {
      const stream = videoEl && videoEl.srcObject;
      if (stream && stream.getTracks) {
        stream.getTracks().forEach(t => t.stop());
      }
    } catch (e) { /* ignore */ }
    try { faceMesh.close && faceMesh.close(); } catch (e) { /* ignore */ }
    try { renderer.dispose(); } catch (e) { /* ignore */ }
    try { audioCtx && audioCtx.close && audioCtx.close(); } catch (e) { /* ignore */ }
  };
}
