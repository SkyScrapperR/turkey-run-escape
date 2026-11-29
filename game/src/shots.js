// Screenshot scenes behind ?shot=start|play|chase|escape|end. Each plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot that looks ahead
// for knives and ovens, chases corn, and sprints toward the barn, so each frame is a real moment
// of a run and the same seed always gives the same frame.
import { ESCAPE, FIELD, PLAYER, STEP } from './config.js';
import { EVENT_ESCAPE, EVENT_OVER, KIND_CORN, KIND_KNIFE } from './world.js';
import { SCREEN_ESCAPED, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 22;
const CHASE_SECONDS = 34;
const END_LIMIT_SECONDS = 900;
const HORIZON = 1.4;
const SAMPLE = 1 / 45;
const DIRECTIONS = [0, -1, 1];
const MARGIN = 12;

/** Seconds until moving in `direction` (-1, 0, 1) hits a knife or an oven; Infinity if clear. */
function timeToHit(state, direction) {
  const player = state.player;
  for (let t = SAMPLE; t <= HORIZON; t += SAMPLE) {
    const x = Math.min(FIELD.width - player.width, Math.max(0, player.x + direction * PLAYER.speed * t));
    for (let index = 0; index < state.items.length; index += 1) {
      const item = state.items[index];
      if (!item.active || item.kind === KIND_CORN) continue;
      const y = item.y + item.speed * t;
      if (y + item.height > player.y && y < player.y + player.height && item.x < x + player.width + MARGIN && item.x + item.width > x - MARGIN) return t;
    }
  }
  return Infinity;
}

/** Of the safe ways to move, the one toward the lowest corn (or the barn); else the one hit last. */
function autopilot(state, sprint) {
  const player = state.player;
  let corn = null;
  for (let index = 0; index < state.items.length; index += 1) {
    const item = state.items[index];
    if (item.active && item.kind === KIND_CORN && (corn === null || item.y > corn.y)) corn = item;
  }
  const target = corn === null ? FIELD.width : corn.x + corn.width / 2;
  const centre = player.x + player.width / 2;
  const wanted = target > centre + 8 ? 1 : target < centre - 8 ? -1 : 0;
  let best = wanted;
  let bestTime = timeToHit(state, wanted);
  for (let index = 0; index < DIRECTIONS.length && bestTime !== Infinity; index += 1) {
    const time = timeToHit(state, DIRECTIONS[index]);
    if (time > bestTime) {
      bestTime = time;
      best = DIRECTIONS[index];
    }
  }
  return { direction: best, sprint: sprint && best !== 0 && centre < FIELD.width - 260 };
}

/** Advance a scene for `seconds`; stop early only on an escape or a loss of all lives. */
function advance(world, seconds, sprint) {
  for (let index = 0; index < seconds / STEP; index += 1) {
    const pilot = autopilot(world.state, sprint);
    if (world.step(STEP, pilot.direction, pilot.sprint, false) & (EVENT_OVER | EVENT_ESCAPE)) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'start') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, 0, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') advance(world, PLAY_SECONDS, false);
  else if (name === 'chase') advance(world, CHASE_SECONDS, true);
  else if (name === 'escape') {
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      const pilot = autopilot(world.state, true);
      if (world.step(STEP, pilot.direction, pilot.sprint, false) & (EVENT_OVER | EVENT_ESCAPE)) break;
      if (world.state.escape >= ESCAPE.goal * 0.94) break;
    }
  } else {
    // The caught scene: let the farmer do his work without steering away.
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      if (world.step(STEP, 0, false, false) & EVENT_OVER) break;
    }
  }
  const won = world.state.escape >= ESCAPE.goal * 0.94;
  const screen = won ? SCREEN_ESCAPED : world.state.lives === 0 ? SCREEN_OVER : SCREEN_PLAY;
  return { screen, best: world.state.score };
}
