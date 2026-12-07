// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, paused, and game over.
//
// ?seed=N fixes the map. ?shot=start|play|shop|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice, and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorldWithSeed, EVENT_DISCOVER, EVENT_HIT, EVENT_OVER, EVENT_SCAN, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';
import { buyUpgrade } from './upgrades.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorldWithSeed(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.stormTimeLeft());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function scoreOf() {
    const s = world.state;
    return s.credits + Math.round(world.stormTimeLeft()) * 2 + Math.round(s.hull);
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Scan twelve worlds, then dock at Lantern Station.');
  }

  function endGame(won) {
    screen = SCREEN_OVER;
    const score = scoreOf();
    if (score > best) {
      best = score;
      saveBest(best);
    }
    if (won) audio.win();
    else audio.lose();
    announce(won ? `Survey complete. Score ${score}.` : `Run over. Score ${score}.`);
  }

  // Number keys buy in the shop, which is only open while docked.
  window.addEventListener('keydown', (e) => {
    audio.unlock();
    if (screen !== SCREEN_PLAY || !world.state.shopOpen) return;
    const ids = ['scanner', 'tank', 'ion', 'plating'];
    const index = ['1', '2', '3', '4'].indexOf(e.key);
    if (index >= 0 && buyUpgrade(world.state, ids[index])) audio.buy();
  });
  canvas.addEventListener('pointerdown', () => audio.unlock());

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) audio.setMuted(!audio.isMuted());
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    // A click on the title or the end screen starts the game too.
    if (input.mouse.held && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { ix: 0, iy: 0, scan: false, refuel: false, repair: false, shop: false, confirm: false, pause: false, mute: false }, false);
      return;
    }
    const ctrl = input.control(world.state.ship);
    const events = world.step(STEP, ctrl, false);
    if (world.state.ship.thrusting) audio.thrustOn();
    else audio.thrustOff();
    if (events & EVENT_SCAN && !(events & EVENT_DISCOVER)) audio.scanPing();
    if (events & EVENT_DISCOVER) audio.discover();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_OVER) endGame(!!(events & EVENT_WIN));
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      audio.thrustOff();
    }
    renderer.draw(world.state, screen, best, world.stormTimeLeft());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Lantern Reach. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
