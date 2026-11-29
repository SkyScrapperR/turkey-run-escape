// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between five screens: title, play, paused, caught and escaped.
//
// ?seed=N fixes the falling pattern. ?shot=start|play|chase|escape|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, ESCAPE, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CORN, EVENT_ESCAPE, EVENT_HIT, EVENT_LEVEL, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import {
  createRenderer, SCREEN_ESCAPED, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
} from './render.js';
import { stageShot } from './shots.js';
import { SOUND } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.2;
const FLASH_TIME = 0.18;

const params = new URLSearchParams(window.location.search);
const shot = ['start','play','chase','escape','end'].includes(params.get('shot')) ? params.get('shot') : null;
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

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
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, false);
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
  let flash = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function finish(won) {
    screen = won ? SCREEN_ESCAPED : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`${won ? 'Escaped to the barn' : 'Caught for dinner'}. Score ${world.state.score}. Best ${best}.`);
    if (world.state.escape >= ESCAPE.goal) SOUND.escape();
    else SOUND.over();
  }

  function startGame() {
    world.reset();
    SOUND.unlock();
    accumulator = 0;
    flash = 0;
    screen = SCREEN_PLAY;
    announce(`Run! ${LIVES} lives. Reach the barn.`);
    SOUND.start();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_ESCAPED)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, 0, false, true);
      return;
    }
    const events = world.step(STEP, input.direction(), input.sprinting(), false);
    if (events & EVENT_ESCAPE) finish(true);
    else if (events & EVENT_OVER) finish(false);
    else {
      if (events & EVENT_LEVEL) {
        SOUND.level();
        announce(`Level ${world.state.level}. The farmer is faster.`);
      }
      if (events & EVENT_HIT) {
        flash = FLASH_TIME;
        SOUND.hit();
        announce(world.state.lives === 1 ? 'Hit. 1 life left.' : `Hit. ${world.state.lives} lives left.`);
      } else if (events & EVENT_CORN) SOUND.corn(world.state.combo);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    // One delta for both catch-up and the hit flash; `last` is updated after it is read.
    const delta = Math.min((now - last) / 1000, MAX_FRAME);
    accumulator += delta;
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    flash = Math.max(0, flash - delta);
    renderer.draw(world.state, screen, best, flash > 0);
  }

  // Leaving the tab pauses a running game rather than letting knives fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Turkey Escape. Press Space or click to run to the barn.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
