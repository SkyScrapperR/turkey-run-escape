// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred; the margin is filled with a dark harvest backdrop.
// Flat canvas shapes draw the turkey, the farmer, knives, ovens, corn and the barn, with a HUD,
// panels, floating feedback and a progress bar. Number text is rebuilt only when the number changes.
import { ESCAPE, FIELD, FONT, LEVEL, LIVES, PALETTE } from './config.js';
import { KIND_CORN, KIND_OVEN } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_ESCAPED = 'escaped';

const PANEL = { width: 680, top: 140, line: 36, bottom: 76 };
const LIFE_SIZE = 20;
const LIFE_GAP = 8;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const levelLabel = cachedLabel('Level ');
  const finalLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');
  const escapeLabel = cachedLabel('To the barn ');
  let promptPhase = 0;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawKnife(item) {
    const handle = item.height * 0.35;
    // Spin around the middle of the blade as it falls: the angle comes from its own height, so
    // two knives at the same height line up and no extra state is needed.
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    context.save();
    context.translate(cx, cy);
    context.rotate(item.y * 0.012);
    context.translate(-cx, -cy);
    context.fillStyle = PALETTE.handle;
    context.fillRect(item.x + item.width * 0.4, item.y, item.width * 0.2, handle);
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(item.x, item.y + handle);
    context.lineTo(item.x + item.width, item.y + handle);
    context.lineTo(item.x + item.width / 2, item.y + item.height);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawCorn(item, time) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    // A slow sway so a cob reads as something worth chasing rather than a dot.
    context.save();
    context.translate(cx, cy);
    context.rotate(Math.sin(time * 3 + item.x * 0.02) * 0.25);
    context.fillStyle = PALETTE.corn;
    context.beginPath();
    context.ellipse(0, 0, item.width / 3, item.height / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.cornLeaf;
    context.beginPath();
    context.ellipse(0, -item.height * 0.42, item.width / 5, item.height / 5, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawOven(item, time) {
    context.fillStyle = PALETTE.oven;
    context.fillRect(item.x, item.y, item.width, item.height);
    context.fillStyle = PALETTE.ovenDoor;
    context.fillRect(item.x + 12, item.y + 26, item.width - 24, item.height - 38);
    // The fire inside breathes, and smoke trails above the stovepipe.
    const glow = 0.55 + 0.45 * Math.sin(time * 7 + item.x);
    context.globalAlpha = glow;
    context.fillStyle = PALETTE.ovenGlow;
    context.fillRect(item.x + 20, item.y + 34, item.width - 40, item.height - 54);
    context.globalAlpha = 1;
    context.fillStyle = PALETTE.oven;
    context.fillRect(item.x + item.width / 2 - 18, item.y - 8, 36, 10);
    for (let puff = 0; puff < 3; puff += 1) {
      const rise = (time * 40 + puff * 22) % 66;
      context.globalAlpha = Math.max(0, 0.35 - rise / 190);
      context.fillStyle = PALETTE.smoke;
      context.beginPath();
      context.arc(item.x + item.width / 2 + Math.sin(time * 2 + puff) * 10, item.y - 14 - rise, 7 + puff * 2, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawTurkey(player, flash, time) {
    const cx = player.x + player.width / 2;
    const base = player.y + player.height;
    // Waddle: the whole bird leans and bobs as it moves, so standing still still looks alive.
    const bob = Math.sin(time * (player.sprint ? 22 : 12)) * (player.sprint ? 3 : 1.5);
    const lean = Math.sin(time * (player.sprint ? 11 : 6)) * 0.05;
    const step = Math.sin(time * (player.sprint ? 18 : 9)) * 4;
    context.save();
    context.translate(cx, base + bob);
    context.rotate(lean);

    // Two legs with splayed feet, swinging out of phase: the bird walks instead of sliding.
    context.strokeStyle = PALETTE.beak;
    context.lineWidth = 4;
    context.lineCap = 'round';
    for (let leg = 0; leg < 2; leg += 1) {
      const swing = leg === 0 ? step : -step;
      context.beginPath();
      context.moveTo(-6 + leg * 12, -16);
      context.lineTo(-6 + leg * 12 + swing, -2);
      context.moveTo(-6 + leg * 12 + swing - 5, 0);
      context.lineTo(-6 + leg * 12 + swing + 6, 0);
      context.stroke();
    }

    // The tail fan: five feathers on separate arcs, spread behind the body with pale tips.
    for (let index = 0; index < 5; index += 1) {
      const angle = -2.5 + index * 0.32;
      const radius = 34 - Math.abs(index - 2) * 3;
      context.fillStyle = PALETTE.tail[index % PALETTE.tail.length];
      context.beginPath();
      context.ellipse(Math.cos(angle) * radius * 0.55, -30 + Math.sin(angle) * radius * 0.55, 17, 9, angle + Math.PI / 2, 0, Math.PI * 2);
      context.fill();
    }

    // Body: a teardrop leaning right, so the silhouette is not a circle.
    context.fillStyle = flash ? PALETTE.text : PALETTE.player;
    context.beginPath();
    context.ellipse(0, -30, 24, 20, -0.12, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.playerLight;
    context.beginPath();
    context.ellipse(4, -34, 15, 11, -0.12, 0, Math.PI * 2);
    context.fill();

    // Neck and head rise forward, in profile, with a beak and a wattle hanging under it.
    context.fillStyle = PALETTE.player;
    context.beginPath();
    context.ellipse(17, -50, 8, 13, 0.2, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.head;
    context.beginPath();
    context.arc(22, -60, 8, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(29, -61);
    context.lineTo(38, -57);
    context.lineTo(29, -54);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wattle;
    context.beginPath();
    context.ellipse(27, -50, 4, 7, 0.1, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.arc(25, -62, 2, 0, Math.PI * 2);
    context.fill();

    // Sprint streaks trail behind the tail.
    if (player.sprint) {
      context.fillStyle = PALETTE.accent;
      context.fillRect(-46, -34, 14, 5);
      context.fillRect(-58, -26, 9, 4);
      context.fillRect(-52, -44, 11, 4);
    }
    context.restore();
  }

  function drawFarmer(farmer, time) {
    const x = farmer.x;
    const base = farmer.y + farmer.height;
    // The legs swing in time with the walk, and the arms swing opposite, so the chase reads.
    const swing = Math.sin(time * 8) * 8;
    context.fillStyle = PALETTE.farmer;
    context.fillRect(x + 18, base - 58, farmer.width - 36, 58);
    context.fillStyle = PALETTE.farmerSkin;
    context.fillRect(x + 26, base - 84, farmer.width - 52, 28);
    context.fillStyle = PALETTE.farmerHat;
    context.fillRect(x + 12, base - 92, farmer.width - 24, 9);
    context.fillRect(x + 24, base - 104, farmer.width - 48, 14);
    context.fillStyle = PALETTE.farmer;
    context.fillRect(x + 8, base - 56 + swing, 10, 46);
    context.fillRect(x + farmer.width - 18, base - 56 - swing, 10, 46);
    if (farmer.alert > 0.2) {
      text('!', x + farmer.width / 2, base - 112, 30, PALETTE.wattle, 'center');
    }
  }

  function drawBarn() {
    const x = FIELD.width - 210;
    const y = FIELD.groundY - 250;
    context.fillStyle = PALETTE.barn;
    context.fillRect(x, y + 44, 190, 206);
    context.fillStyle = PALETTE.barnRoof;
    context.beginPath();
    context.moveTo(x - 16, y + 46);
    context.lineTo(x + 95, y);
    context.lineTo(x + 206, y + 46);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.ovenDoor;
    context.fillRect(x + 55, y + 104, 80, 146);
    context.strokeStyle = PALETTE.corn;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(x + 55, y + 104);
    context.lineTo(x + 135, y + 250);
    context.moveTo(x + 135, y + 104);
    context.lineTo(x + 55, y + 250);
    context.stroke();
    text('BARN', x + 95, y + 88, 26, PALETTE.text, 'center');
  }

  function drawField(state, flash) {
    // One clock for every wobble: the world's own elapsed time, so a paused game holds still.
    const time = state.elapsed;
    const sky = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(1, PALETTE.sky);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = '#4a2c1b';
    context.beginPath();
    context.arc(230, FIELD.groundY + 40, 230, Math.PI, 0);
    context.arc(720, FIELD.groundY + 80, 320, Math.PI, 0);
    context.fill();
    for (let index = 0; index < 14; index += 1) {
      const x = (index * 97 + 60) % FIELD.width;
      const y = 80 + (index * 53) % 420;
      context.fillStyle = index % 3 === 0 ? PALETTE.accent : '#b45c28';
      context.fillRect(x, y, 7, 11);
    }
    // Drifting leaves: a cheap parallax that makes the field feel windy.
    for (let index = 0; index < 9; index += 1) {
      const drift = (time * (18 + index * 3) + index * 141) % (FIELD.width + 80) - 40;
      const fall = (time * (26 + index * 5) + index * 97) % (FIELD.groundY - 60);
      context.globalAlpha = 0.5;
      context.fillStyle = index % 2 === 0 ? PALETTE.accent : PALETTE.wattle;
      context.save();
      context.translate(drift, 40 + fall);
      context.rotate(time * 2 + index);
      context.fillRect(-4, -2, 9, 5);
      context.restore();
    }
    context.globalAlpha = 1;
    drawBarn();
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.groundStripe;
    for (let index = 0; index < 12; index += 1) context.fillRect(index * 110, FIELD.groundY + 24, 56, 5);

    const items = state.items;
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      if (item.kind === KIND_CORN) drawCorn(item, time);
      else if (item.kind === KIND_OVEN) drawOven(item, time);
      else drawKnife(item);
    }
    drawFarmer(state.farmer, time);
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (state.player.invulnerable === 0 || Math.floor(state.player.invulnerable * 10) % 2 === 1) drawTurkey(state.player, flash, time);
  }

  const comboLabel = cachedLabel('x');

  function drawHud(state) {
    // A soft scrim behind the top strip, so falling knives never collide with the numbers.
    const scrim = context.createLinearGradient(0, 0, 0, 112);
    scrim.addColorStop(0, 'rgba(13, 8, 6, 0.82)');
    scrim.addColorStop(1, 'rgba(13, 8, 6, 0)');
    context.fillStyle = scrim;
    context.fillRect(0, 0, FIELD.width, 112);
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 18, 26, PALETTE.text, 'left');
    text(levelLabel(state.level), FIELD.width / 2, 18, 26, PALETTE.text, 'center');
    if (state.combo > 1) {
      // A live combo sits under the score and dims as its window runs out.
      context.globalAlpha = Math.min(1, state.comboTimer / 1.2);
      text(comboLabel(state.combo), 24, 50, 22, PALETTE.corn, 'left');
      context.globalAlpha = 1;
    }
    const firstLife = FIELD.width - 24 - LIVES * (LIFE_SIZE + LIFE_GAP) + LIFE_GAP;
    text('Lives', firstLife - 12, 18, 26, PALETTE.text, 'right');
    for (let life = 0; life < LIVES; life += 1) {
      const x = firstLife + life * (LIFE_SIZE + LIFE_GAP);
      const lit = life < state.lives;
      context.fillStyle = lit ? PALETTE.player : PALETTE.panel;
      context.fillRect(x, 22, LIFE_SIZE, LIFE_SIZE);
      // An outline, not just a colour, so an empty pip reads as empty rather than invisible.
      context.strokeStyle = lit ? PALETTE.text : PALETTE.muted;
      context.lineWidth = 2;
      context.strokeRect(x + 1, 23, LIFE_SIZE - 2, LIFE_SIZE - 2);
    }
    const barX = 300;
    const barW = FIELD.width - 600;
    const progress = Math.min(1, state.escape / ESCAPE.goal);
    context.fillStyle = PALETTE.panel;
    context.fillRect(barX, 58, barW, 16);
    context.fillStyle = PALETTE.accent;
    context.fillRect(barX, 58, barW * progress, 16);
    // The barn end of the bar is marked with a flag, so the last stretch is visible at a glance.
    context.fillStyle = PALETTE.barnRoof;
    context.fillRect(barX + barW - 3, 50, 3, 32);
    context.beginPath();
    context.moveTo(barX + barW - 3, 50);
    context.lineTo(barX + barW - 19, 55);
    context.lineTo(barX + barW - 3, 60);
    context.closePath();
    context.fill();
    text(escapeLabel(Math.round(progress * 100)) + '%', FIELD.width / 2, 84, 20, PALETTE.text, 'center');
  }

  function roundRect(x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.shadow;
    roundRect(x + 6, y + 10, PANEL.width, height, 18);
    context.fill();
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, PANEL.width, height, 18);
    context.fill();
    context.fillStyle = accent ?? PALETTE.accent;
    roundRect(x, y, PANEL.width, 8, 4);
    context.fill();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 92, 52, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 23, PALETTE.muted, 'center');
    }
    // The prompt breathes so it reads as a button rather than a label.
    const pulse = 0.7 + 0.3 * Math.sin(promptPhase * 3.4);
    context.globalAlpha = pulse;
    text(prompt, FIELD.width / 2, y + height - 40, 24, PALETTE.corn, 'center');
    context.globalAlpha = 1;
  }

  /** A level change announces itself for the first moments of each level, then fades out. */
  function drawLevelBanner(state) {
    const since = state.elapsed % LEVEL.seconds;
    if (state.level === 1 || since > 1.6) return;
    context.globalAlpha = Math.min(1, (1.6 - since) / 0.6);
    text(`Level ${state.level}`, FIELD.width / 2, 150, 44, PALETTE.accent, 'center');
    context.globalAlpha = 1;
  }

  const TITLE_LINES = [
    'Thanksgiving is at dawn. Reach the barn before the farmer does.',
    'Dodge knives and ovens. Catch corn. Sprint to escape.',
    'Move: left/right arrows or A/D   Sprint: Shift   Pause: P',
    '',
  ];
  const PAUSED_LINES = ['The farmer and the knives will wait for you.'];
  const OVER_LINES = ['', '', ''];
  const ESCAPED_LINES = ['', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, flash) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    promptPhase = state.elapsed;
    drawField(state, flash);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[3] = bestLabel(best);
      drawPanel('Turkey Escape', TITLE_LINES, 'Press Space or click to run');
      return;
    }
    drawHud(state);
    drawLevelBanner(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = `Reached level ${state.level}`;
      OVER_LINES[2] = bestLabel(best);
      drawPanel('Caught for dinner', OVER_LINES, 'Press Space or click to run again', PALETTE.wattle);
    } else if (screen === SCREEN_ESCAPED) {
      ESCAPED_LINES[0] = finalLabel(state.score);
      ESCAPED_LINES[1] = `Escaped in ${state.elapsed.toFixed(1)}s`;
      ESCAPED_LINES[2] = bestLabel(best);
      drawPanel('You escaped to the barn!', ESCAPED_LINES, 'Press Space or click to run again', PALETTE.corn);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
