// The screen: one canvas, one monospace grid. The map fills the left, a
// panel on the right names the seed, the region, the quest, the clue and the
// gear, and the log underneath tells the climb's story. Every glyph is drawn
// from the game's own state, so a screenshot is the game itself.

import { CELL_H, CELL_W, COLS, MAP_H, MAP_W, PALETTE, PANEL_X, ROWS } from './config.js';
import { TILE, regionAt } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WON = 'won';

const TILE_COLOR = {
  [TILE.ROCK]: PALETTE.wall,
  [TILE.FLOOR]: PALETTE.floor,
  [TILE.TRAIL]: PALETTE.trail,
  [TILE.PINE]: PALETTE.pine,
  [TILE.STREAM]: PALETTE.water,
  [TILE.ICE]: PALETTE.ice,
  [TILE.CLIFF]: PALETTE.cliff,
  [TILE.DARK]: PALETTE.dark,
  [TILE.STORM]: PALETTE.cold,
  [TILE.RUBBLE]: PALETTE.danger,
  [TILE.FIRE]: PALETTE.fire,
  [TILE.CAMP]: PALETTE.good,
  [TILE.SHRINE]: PALETTE.relic,
  [TILE.BELL]: PALETTE.relic,
};

const FOE_COLOR = {
  goat: PALETTE.goat,
  wolf: PALETTE.wolf,
  wraith: PALETTE.wraith,
  beast: PALETTE.beast,
};

const GEAR_LABEL = {
  crampons: 'Crampons',
  lantern: 'Lantern',
  rope: 'Rope',
  cloak: 'Storm cloak',
  pickaxe: 'Pickaxe',
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const width = COLS * CELL_W;
  const height = ROWS * CELL_H;
  canvas.width = width;
  canvas.height = height;

  function cell(col, row, ch, color, bold) {
    ctx.fillStyle = color;
    ctx.font = `${bold ? 'bold ' : ''}${Math.floor(CELL_H * 0.82)}px ${'"DejaVu Sans Mono", monospace'}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, col * CELL_W + 1, row * CELL_H + CELL_H / 2 + 1);
  }

  function text(col, row, str, color, bold) {
    ctx.fillStyle = color;
    ctx.font = `${bold ? 'bold ' : ''}${Math.floor(CELL_H * 0.82)}px ${'"DejaVu Sans Mono", monospace'}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, col * CELL_W + 1, row * CELL_H + CELL_H / 2 + 1);
  }

  function wrap(str, maxChars) {
    const words = str.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      if ((line + ' ' + word).trim().length > maxChars && line) {
        lines.push(line);
        line = word;
      } else {
        line = (line + ' ' + word).trim();
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function drawMap(state) {
    for (let y = 0; y < MAP_H; y += 1) {
      for (let x = 0; x < MAP_W; x += 1) {
        const tile = state.grid[y][x];
        const ch = tile === TILE.DARK ? '.' : tile;
        cell(x, y, ch, TILE_COLOR[tile] ?? PALETTE.text, false);
      }
    }
    for (const item of state.items) {
      const color = item.kind === 'gear' ? PALETTE.gear
        : item.kind === 'idol' ? PALETTE.relic
        : item.kind === 'shard' ? PALETTE.relic
        : item.kind === 'clue' || item.kind === 'falseclue' ? PALETTE.accent
        : PALETTE.text;
      cell(item.x, item.y, item.ch, color, true);
    }
    for (const foe of state.enemies) {
      if (foe.hp <= 0) continue;
      cell(foe.x, foe.y, foe.aim ? '!' : foe.ch, FOE_COLOR[foe.kind], true);
      if (foe.maxHp > 6 && foe.hp < foe.maxHp) {
        text(foe.x, foe.y - 1, `${foe.hp}`, PALETTE.danger, false);
      }
    }
    const p = state.player;
    cell(p.x, p.y, '@', PALETTE.player, true);
  }

  function drawPanel(state) {
    const x = PANEL_X;
    const w = COLS - PANEL_X;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x * CELL_W, 0, w * CELL_W, ROWS * CELL_H);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(x * CELL_W - 2, 0, 2, ROWS * CELL_H);
    let row = 0;
    const head = (label) => {
      text(x + 1, row, label, PALETTE.accent, true);
      row += 1;
    };
    const line = (str, color = PALETTE.text) => {
      for (const part of wrap(str, w - 2)) {
        text(x + 1, row, part, color, false);
        row += 1;
      }
    };

    head('WHEN THE MOUNTAIN CALLS');
    line(`Seed ${state.seed}   Region ${regionAt(state.player.x, state.player.y) || 1} of 9`, PALETTE.muted);
    row += 1;
    head('QUEST');
    line(`${state.quest.done ? 'DONE — ' : ''}${state.quest.title}`);
    for (const part of wrap(state.quest.blurb, w - 2)) {
      text(x + 1, row, part, PALETTE.muted, false);
      row += 1;
    }
    row += 1;
    head('CLUE');
    if (state.clueFound) line(state.quest.clue, PALETTE.good);
    else if (state.falseClueFound) line('A torn map lied about region 7. The true clue is still out there.', PALETTE.danger);
    else line('Not yet found — search the foothills (region 2).', PALETTE.muted);
    row += 1;
    head('GEAR');
    const gear = [...state.player.gear].map((g) => GEAR_LABEL[g]);
    line(gear.length > 0 ? gear.join(' · ') : 'Nothing yet — gear opens the gates.', gear.length > 0 ? PALETTE.text : PALETTE.muted);
    line(`Rations ${state.player.rations}   Torches ${state.player.torches}${state.player.hasIdol ? '   Idol *' : ''}${state.player.shards > 0 ? `   Shards ${state.player.shards}/2` : ''}`, PALETTE.muted);
    row += 1;
    head('CLIMBER');
    const hpBar = '♥'.repeat(Math.max(0, Math.ceil(state.player.hp / 3))) + '·'.repeat(Math.max(0, 10 - Math.ceil(state.player.hp / 3)));
    line(`HP ${state.player.hp}/${state.player.maxHp} ${hpBar}`);
    line(`Warmth ${state.player.warmth}/${state.player.maxWarmth}   Turns ${state.turns}`);
    if (state.changed) {
      row += 1;
      line('THE PASS HAS CHANGED: rockfall behind you, a goat-track below, fresh wolves.', PALETTE.danger);
    }
    row += 1;
    head('LOG');
    // The log gets only the rows up to the footer: the last lines that fit.
    const room = Math.max(0, ROWS - 4 - row);
    const logLines = [];
    for (const message of state.log.slice(-6)) logLines.push(...wrap(message, w - 2));
    for (const part of logLines.slice(-room)) {
      text(x + 1, row, part, PALETTE.muted, false);
      row += 1;
    }
    row = ROWS - 3;
    line('Arrows/WASD/HJKL to move', PALETTE.dim);
    line('. wait · R rest · T torch', PALETTE.dim);
    line('E eat · art all original', PALETTE.dim);
  }

  function drawTitle(state) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, width, height);
    const cx = 18;
    let row = 6;
    text(cx, row, 'WHEN THE MOUNTAIN CALLS', PALETTE.accent, true);
    row += 2;
    text(cx, row, 'An ASCII roguelike in nine seeded regions.', PALETTE.text, false);
    row += 1;
    text(cx, row, 'One @ climber. One quest per seed: a relic, a curse, or a beast.', PALETTE.text, false);
    row += 1;
    text(cx, row, 'Gear opens the gates. The pass changes behind you. Death ends the run.', PALETTE.text, false);
    row += 2;
    text(cx, row, `Seed ${state.seed} — ${state.quest.title}`, PALETTE.good, true);
    row += 1;
    text(cx, row, state.quest.blurb, PALETTE.muted, false);
    row += 2;
    text(cx, row, 'Goats lower their horns before they charge — step aside.', PALETTE.muted, false);
    row += 1;
    text(cx, row, 'A bitten wolf is winded — strike it then, twice as hard.', PALETTE.muted, false);
    row += 1;
    text(cx, row, 'Wraiths hate campfire light. Cold bites high up: keep warm.', PALETTE.muted, false);
    row += 3;
    text(cx, row, 'Press Enter or click to climb.  Arrows / WASD / HJKL to move.', PALETTE.accent, true);
    row += 2;
    text(cx, row, `Best climb: ${state.best > 0 ? `${state.best} turns` : 'none yet'}`, PALETTE.dim, false);
  }

  function drawEnd(state, won) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, width, height);
    const cx = 18;
    let row = 8;
    text(cx, row, won ? 'YOU CAME DOWN THE MOUNTAIN' : 'THE MOUNTAIN KEEPS YOU', won ? PALETTE.good : PALETTE.danger, true);
    row += 2;
    text(cx, row, state.cause, PALETTE.text, false);
    row += 2;
    text(cx, row, `Seed ${state.seed} — ${state.quest.title}`, PALETTE.muted, false);
    row += 1;
    text(cx, row, `Turns ${state.turns}   Regions visited: the climb reached region ${regionAt(state.player.x, state.player.y) || 1} of 9`, PALETTE.muted, false);
    row += 1;
    text(cx, row, `Quest: ${state.objectiveDone ? 'goal done' : 'goal not done'}   Gear carried: ${[...state.player.gear].map((g) => GEAR_LABEL[g]).join(', ') || 'none'}`, PALETTE.muted, false);
    row += 3;
    text(cx, row, 'Press Enter or click to climb again, with a new seed.', PALETTE.accent, true);
  }

  function draw(state, screen) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, width, height);
    if (screen === SCREEN_TITLE) {
      drawTitle(state);
      return;
    }
    if (screen === SCREEN_OVER) {
      drawEnd(state, false);
      return;
    }
    if (screen === SCREEN_WON) {
      drawEnd(state, true);
      return;
    }
    drawMap(state);
    drawPanel(state);
  }

  return { draw };
}
