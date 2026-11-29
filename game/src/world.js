// The game's rules and state, with no drawing and no browser in it: the turkey's run to the barn,
// the farmer closing in, falling knives, ovens and corn cobs, and the score, lives and escape meter.
// step() advances one fixed step and returns bit flags so the caller can react without the world
// knowing about screens or sound. Nothing here allocates after createWorld returns.
import { CORN, ESCAPE, FARMER, FIELD, KNIFE, LEVEL, LIVES, OVEN, PLAYER, POOL_SIZE } from './config.js';

export const KIND_KNIFE = 0;
export const KIND_CORN = 1;
export const KIND_OVEN = 2;

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_OVER = 4;
export const EVENT_ESCAPE = 8;
export const EVENT_LEVEL = 16;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const player = {
    x: 0, y: FIELD.groundY - PLAYER.height, width: PLAYER.width, height: PLAYER.height,
    invulnerable: 0, sprint: 0,
  };
  const farmer = { x: -FARMER.startGap, y: FIELD.groundY - FARMER.height, width: FARMER.width, height: FARMER.height, alert: 0 };
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({ active: false, kind: KIND_KNIFE, x: 0, y: 0, width: 0, height: 0, speed: 0 });
  }
  const state = {
    player, farmer, items, score: 0, lives: LIVES, level: 1, elapsed: 0,
    escape: 0, knifeTimer: 0, cornTimer: 0, ovenTimer: 0, combo: 0, comboTimer: 0,
  };

  function reset() {
    player.x = 120;
    player.invulnerable = 0;
    player.sprint = 0;
    farmer.x = player.x - FARMER.startGap;
    farmer.alert = 0;
    for (const item of items) item.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.level = 1;
    state.elapsed = 0;
    state.escape = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.knifeTimer = KNIFE.interval;
    state.cornTimer = CORN.interval;
    state.ovenTimer = OVEN.first;
  }

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) if (!items[index].active) return items[index];
    return null;
  }

  function spawnKnife() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_KNIFE;
    item.width = KNIFE.minWidth + random() * (KNIFE.maxWidth - KNIFE.minWidth);
    item.height = KNIFE.height;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = KNIFE.speed + KNIFE.speedPerLevel * (state.level - 1) + random() * KNIFE.speedJitter;
  }

  function spawnOven(random) {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_OVEN;
    item.width = OVEN.width;
    item.height = OVEN.height;
    // Drop it ahead of the turkey's lane so it forces a move, but never off the playfield.
    const ahead = Math.min(FIELD.width, player.x + 180 + random() * 260);
    const lanes = OVEN.targets;
    const lane = Math.min(lanes - 1, Math.floor((ahead / FIELD.width) * lanes));
    item.x = Math.min(FIELD.width - item.width, Math.max(0, lane * (FIELD.width / lanes) + random() * 120));
    item.y = -item.height;
    item.speed = OVEN.speed + OVEN.speedPerLevel * (state.level - 1);
    farmer.alert = 1;
  }

  function spawnCorn() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_CORN;
    item.width = CORN.size;
    item.height = CORN.size;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = CORN.speed + CORN.speedPerLevel * (state.level - 1);
  }

  function knifeInterval() {
    return Math.max(KNIFE.minInterval, KNIFE.interval * KNIFE.intervalScale ** (state.level - 1));
  }

  function ovenInterval() {
    return Math.max(OVEN.minInterval, OVEN.interval * OVEN.intervalScale ** (state.level - 1));
  }

  /**
   * One fixed step. `direction` is -1, 0 or 1; `sprinting` adds speed and progress at a cost:
   * the farmer hears it and closes in. With `harmless` set (the title screen's backdrop) things
   * fall but nothing touches the player and nothing scores.
   */
  function step(dt, direction, sprinting, harmless) {
    let events = 0;
    state.elapsed += dt;
    const level = Math.min(LEVEL.max, 1 + Math.floor(state.elapsed / LEVEL.seconds));
    if (level !== state.level) {
      state.level = level;
      events |= EVENT_LEVEL;
    }

    player.sprint = sprinting && direction !== 0 ? 1 : 0;
    const speed = PLAYER.speed + player.sprint * FARMER.sprintRelief;
    player.x = Math.min(FIELD.width - player.width, Math.max(0, player.x + direction * speed * dt));
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    // The farmer patrols a fixed gap behind when the turkey walks, closes when it is spotted or
    // loiters, and drops back while the turkey sprints. Caught from behind is a loss of a life.
    const chase = FARMER.closeSpeed + FARMER.closePerLevel * (state.level - 1) + farmer.alert * 22;
    farmer.x += (chase - player.sprint * FARMER.sprintRelief * 0.7) * dt;
    farmer.alert = Math.max(0, farmer.alert - dt * 0.4);
    const farmerBox = { x: farmer.x, y: farmer.y + 24, width: farmer.width, height: farmer.height - 24 };

    if (!harmless) {
      state.escape += (ESCAPE.baseRate + player.sprint * ESCAPE.sprintRate) * dt;
      if (state.escape >= ESCAPE.goal) {
        state.escape = ESCAPE.goal;
        events |= EVENT_ESCAPE;
        return events;
      }
    }

    state.knifeTimer -= dt;
    if (state.knifeTimer <= 0) {
      spawnKnife();
      state.knifeTimer += knifeInterval();
    }
    state.cornTimer -= dt;
    if (state.cornTimer <= 0) {
      spawnCorn();
      state.cornTimer += CORN.interval + random() * CORN.intervalJitter;
    }
    state.ovenTimer -= dt;
    if (state.ovenTimer <= 0) {
      spawnOven(random);
      state.ovenTimer += ovenInterval();
    }

    if (state.comboTimer > 0) {
      state.comboTimer = Math.max(0, state.comboTimer - dt);
      if (state.comboTimer === 0) state.combo = 0;
    }

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      item.y += item.speed * dt;
      if (item.y > FIELD.groundY) {
        item.active = false;
        if (item.kind === KIND_KNIFE && !harmless) state.score += KNIFE.dodgePoints;
        continue;
      }
      if (harmless || !overlaps(item, player)) continue;
      if (item.kind === KIND_CORN) {
        item.active = false;
        state.combo = Math.min(CORN.comboMax, state.combo + 1);
        state.comboTimer = CORN.comboTime;
        state.score += CORN.points * state.combo;
        events |= EVENT_CORN;
      } else if (player.invulnerable === 0) {
        item.active = false;
        state.lives -= 1;
        state.combo = 0;
        state.comboTimer = 0;
        player.invulnerable = PLAYER.invulnerable;
        farmer.alert = 1;
        events |= EVENT_HIT;
        if (state.lives === 0) {
          events |= EVENT_OVER;
          break;
        }
      }
    }
    if (!(events & EVENT_OVER) && !harmless && player.invulnerable === 0 && overlaps(farmerBox, player)) {
      state.lives -= 1;
      state.combo = 0;
      state.comboTimer = 0;
      player.invulnerable = PLAYER.invulnerable;
      player.x += 90;
      farmer.x -= 180;
      events |= EVENT_HIT;
      if (state.lives === 0) events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
