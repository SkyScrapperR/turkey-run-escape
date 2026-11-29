// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred; the margin is filled with a dark harvest backdrop.
// Flat canvas shapes draw the turkey, the farmer, knives, ovens, corn and the barn, with a HUD,
// panels, floating feedback and a progress bar. Number text is rebuilt only when the number changes.
import { ESCAPE, FIELD, FONT, LIVES, PALETTE } from './config.js';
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
    context.fillStyle = PALETTE.handle;
    context.fillRect(item.x + item.width * 0.4, item.y, item.width * 0.2, handle);
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(item.x, item.y + handle);
    context.lineTo(item.x + item.width, item.y + handle);
    context.lineTo(item.x + item.width / 2, item.y + item.height);
    context.closePath();
    context.fill();
  }

  function drawOven(item) {
    context.fillStyle = PALETTE.oven;
    context.fillRect(item.x, item.y, item.width, item.height);
    context.fillStyle = PALETTE.ovenDoor;
    context.fillRect(item.x + 12, item.y + 26, item.width - 24, item.height - 38);
    context.fillStyle = PALETTE.ovenGlow;
    context.fillRect(item.x + 20, item.y + 34, item.width - 40, item.height - 54);
    context.fillStyle = PALETTE.oven;
    context.fillRect(item.x + item.width / 2 - 18, item.y - 8, 36, 10);
  }

  function drawTurkey(player, flash) {
    const cx = player.x + player.width / 2;
    const base = player.y + player.height;
    for (let index = 0; index < 3; index += 1) {
      context.fillStyle = PALETTE.tail[index];
      context.beginPath();
      context.arc(cx, base - 10, player.width * (0.66 - index * 0.13), Math.PI, 0);
      context.fill();
    }
    context.fillStyle = flash ? PALETTE.text : PALETTE.player;
    context.beginPath();
    context.ellipse(cx, base - 12, player.width * 0.32, player.height * 0.78, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.head;
    context.fillRect(cx - 8, base - 48, 16, 20);
    context.fillStyle = PALETTE.beak;
    context.fillRect(cx + 8, base - 42, 10, 7);
    context.fillStyle = PALETTE.wattle;
    context.fillRect(cx + 3, base - 31, 7, 11);
    if (player.sprint) {
      context.fillStyle = PALETTE.accent;
      context.fillRect(player.x - 16, base - 8, 12, 5);
      context.fillRect(player.x - 26, base - 3, 8, 4);
    }
  }

  function drawFarmer(farmer) {
    const x = farmer.x;
    const base = farmer.y + farmer.height;
    context.fillStyle = PALETTE.farmer;
    context.fillRect(x + 18, base - 58, farmer.width - 36, 58);
    context.fillStyle = PALETTE.farmerSkin;
    context.fillRect(x + 26, base - 84, farmer.width - 52, 28);
    context.fillStyle = PALETTE.farmerHat;
    context.fillRect(x + 12, base - 92, farmer.width - 24, 9);
    context.fillRect(x + 24, base - 104, farmer.width - 48, 14);
    context.fillStyle = PALETTE.farmer;
    context.fillRect(x + 8, base - 56, 10, 46);
    context.fillRect(x + farmer.width - 18, base - 56, 10, 46);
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
    drawBarn();
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.groundStripe;
    for (let index = 0; index < 12; index += 1) context.fillRect(index * 110, FIELD.groundY + 24, 56, 5);

    const items = state.items;
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      if (item.kind === KIND_CORN) {
        context.fillStyle = PALETTE.corn;
        context.beginPath();
        context.ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 3, item.height / 2, 0, 0, Math.PI * 2);
        context.fill();
      } else if (item.kind === KIND_OVEN) drawOven(item);
      else drawKnife(item);
    }
    drawFarmer(state.farmer);
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (state.player.invulnerable === 0 || Math.floor(state.player.invulnerable * 10) % 2 === 1) drawTurkey(state.player, flash);
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 18, 26, PALETTE.text, 'left');
    text(levelLabel(state.level), FIELD.width / 2, 18, 26, PALETTE.text, 'center');
    const firstLife = FIELD.width - 24 - LIVES * (LIFE_SIZE + LIFE_GAP) + LIFE_GAP;
    text('Lives', firstLife - 12, 18, 26, PALETTE.text, 'right');
    for (let life = 0; life < LIVES; life += 1) {
      context.fillStyle = life < state.lives ? PALETTE.player : PALETTE.groundStripe;
      context.fillRect(firstLife + life * (LIFE_SIZE + LIFE_GAP), 22, LIFE_SIZE, LIFE_SIZE);
    }
    const barX = 300;
    const barW = FIELD.width - 600;
    const progress = Math.min(1, state.escape / ESCAPE.goal);
    context.fillStyle = PALETTE.panel;
    context.fillRect(barX, 58, barW, 16);
    context.fillStyle = PALETTE.accent;
    context.fillRect(barX, 58, barW * progress, 16);
    text(escapeLabel(Math.round(progress * 100)) + '%', FIELD.width / 2, 82, 18, PALETTE.muted, 'center');
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.fillStyle = accent ?? PALETTE.accent;
    context.fillRect(x, y, PANEL.width, 6);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 88, 50, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 23, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 40, 24, PALETTE.corn, 'center');
  }

  const TITLE_LINES = [
    'Thanksgiving is at dawn. Reach the barn before the farmer does.',
    'Dodge knives and ovens. Catch corn. Sprint to escape.',
    'Move: left/right arrows or A/D   Sprint: Shift   Pause: P',
    '',
  ];
  const PAUSED_LINES = ['The farmer and the knives will wait for you.'];
  const OVER_LINES = ['', ''];
  const ESCAPED_LINES = ['', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, flash) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state, flash);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[3] = bestLabel(best);
      drawPanel('Turkey Escape', TITLE_LINES, 'Press Space or click to run');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      drawPanel('Caught for dinner', OVER_LINES, 'Press Space or click to run again', PALETTE.wattle);
    } else if (screen === SCREEN_ESCAPED) {
      ESCAPED_LINES[0] = finalLabel(state.score);
      ESCAPED_LINES[1] = bestLabel(best);
      drawPanel('You escaped to the barn!', ESCAPED_LINES, 'Press Space or click to run again', PALETTE.corn);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
