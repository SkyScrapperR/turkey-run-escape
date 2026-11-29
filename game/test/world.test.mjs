// The rules, exercised headlessly: node --test game/test
import assert from 'node:assert/strict';
import test from 'node:test';
import { ESCAPE, LEVEL, LIVES } from '../src/config.js';
import { createRandom } from '../src/random.js';
import { createWorld, EVENT_ESCAPE, EVENT_LEVEL, EVENT_OVER, KIND_CORN } from '../src/world.js';

const STEP = 1 / 60;

test('the same seed gives the same run', () => {
  const a = createWorld(createRandom(42));
  const b = createWorld(createRandom(42));
  for (let index = 0; index < 600; index += 1) {
    const direction = index % 120 < 60 ? 1 : -1;
    const sprint = index % 200 < 50;
    a.step(STEP, direction, sprint, false);
    b.step(STEP, direction, sprint, false);
  }
  assert.equal(a.state.score, b.state.score);
  assert.equal(a.state.escape, b.state.escape);
});

test('sprinting moves further and fills the escape meter faster', () => {
  const walking = createWorld(createRandom(7));
  const running = createWorld(createRandom(7));
  // Half a second, so neither bird reaches the barn end of the field and both stay comparable.
  for (let index = 0; index < 30; index += 1) {
    walking.step(STEP, 1, false, false);
    running.step(STEP, 1, true, false);
  }
  assert.ok(running.state.player.x > walking.state.player.x);
  assert.ok(running.state.escape > walking.state.escape);
});

test('an idle turkey is caught and the run ends', () => {
  const world = createWorld(createRandom(9));
  let over = false;
  for (let index = 0; index < 60 * 120 && !over; index += 1) over = Boolean(world.step(STEP, 0, false, false) & EVENT_OVER);
  assert.ok(over);
  assert.equal(world.state.lives, 0);
});

test('corn in a row is worth more, and a hit resets the streak', () => {
  const world = createWorld(createRandom(3));
  const corn = world.state.items[0];
  const place = () => {
    corn.active = true;
    corn.kind = KIND_CORN;
    corn.width = 24;
    corn.height = 24;
    corn.x = world.state.player.x;
    corn.y = world.state.player.y;
    corn.speed = 0;
  };
  place();
  world.step(STEP, 0, false, false);
  const first = world.state.score;
  place();
  world.step(STEP, 0, false, false);
  assert.equal(world.state.combo, 2);
  assert.ok(world.state.score > first, 'the second cob pays the doubled combo');
  world.state.player.invulnerable = 0;
  world.state.lives = LIVES;
  const knife = world.state.items[1];
  knife.active = true;
  knife.kind = 0;
  knife.width = 20;
  knife.height = 20;
  knife.x = world.state.player.x;
  knife.y = world.state.player.y;
  knife.speed = 0;
  world.step(STEP, 0, false, false);
  assert.equal(world.state.combo, 0);
});

test('the level clock steps up and stops at the cap', () => {
  const world = createWorld(createRandom(11));
  const levels = [];
  for (let index = 0; index < 60 * (LEVEL.seconds * (LEVEL.max + 2)); index += 1) {
    // Nothing falls and the barn is out of reach: this run is only about the clock.
    for (const item of world.state.items) item.active = false;
    world.state.escape = 0;
    const events = world.step(STEP, 1, false, false);
    if (events & EVENT_LEVEL) levels.push(world.state.level);
  }
  assert.deepEqual(levels.slice(0, 3), [2, 3, 4]);
  assert.equal(world.state.level, LEVEL.max);
  assert.equal(levels.at(-1), LEVEL.max);
});

test('a turkey that only runs right reaches the barn', () => {
  const world = createWorld(createRandom(11));
  let escaped = false;
  for (let index = 0; index < 60 * 120 && !escaped; index += 1) {
    for (const item of world.state.items) item.active = false;
    escaped = Boolean(world.step(STEP, 1, true, false) & EVENT_ESCAPE);
  }
  assert.ok(escaped);
  assert.equal(world.state.escape, ESCAPE.goal);
});
