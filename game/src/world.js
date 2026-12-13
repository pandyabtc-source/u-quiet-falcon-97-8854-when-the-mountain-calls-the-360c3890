// The mountain itself: a seeded pass of nine connected regions, the quest the
// seed sets, the gear that opens the way, the beasts that live in it, and one
// keyboard turn at a time. Nothing here touches the screen or the keyboard;
// render.js draws this state, input.js feeds it, shots.js steers it.

import { COLD_EVERY, FIRE_HEAL, FIRE_WARMTH, MAP_H, MAP_W, PLAYER } from './config.js';
import { createRandom } from './random.js';

export const TILE = {
  ROCK: '#',
  FLOOR: '.',
  TRAIL: ',',
  PINE: 'T',
  STREAM: '~',
  ICE: '%',
  CLIFF: '^',
  DARK: ' ',
  STORM: '=',
  RUBBLE: 'X',
  FIRE: 'f',
  CAMP: 'C',
  SHRINE: 'S',
  BELL: 'O',
};

// Regions sit in a 3x3 grid; each is 20 wide and 11 tall, with one cell of
// rock between neighbours and around the outside. The winding route through
// them is 1-2-3-6-5-4-7-8-9, and each gate on that route asks for one piece
// of gear, found in an earlier region, so the climb teaches the mountain.
const RW = 20;
const RH = 11;
const ROUTE = [1, 2, 3, 6, 5, 4, 7, 8, 9];
const GATES = [
  { a: 3, b: 6, tile: TILE.ICE, gear: 'crampons', name: 'ice bridge' },
  { a: 6, b: 5, tile: TILE.DARK, gear: 'lantern', name: 'dark tunnel' },
  { a: 5, b: 4, tile: TILE.CLIFF, gear: 'rope', name: 'cliff ledge' },
  { a: 4, b: 7, tile: TILE.STORM, gear: 'cloak', name: 'storm ridge' },
];

export const GEAR = {
  crampons: { ch: 'c', name: 'Crampons', text: 'spiked crampons: ice no longer bars the way' },
  lantern: { ch: 'l', name: 'Lantern', text: 'a storm lantern: the dark tunnel can be entered' },
  rope: { ch: 'r', name: 'Rope', text: 'a coiled rope: the cliff ledge can be climbed' },
  cloak: { ch: 'k', name: 'Storm cloak', text: 'a lined storm cloak: the ridge storm can be crossed' },
  pickaxe: { ch: 'p', name: 'Pickaxe', text: 'a pickaxe: rubble can be cleared' },
};

// Where each piece of gear waits, one region before the gate that needs it.
const GEAR_HOME = { crampons: 2, lantern: 3, rope: 6, cloak: 5, pickaxe: 7 };

const QUESTS = [
  {
    kind: 'relic',
    title: 'Recover the Sunstone Idol',
    blurb: 'The Idol sleeps in the summit shrine. Bring it home to base camp.',
    clue: 'The true way runs past the ice and the dark, to the shrine on the summit. The Idol is there, nowhere else.',
  },
  {
    kind: 'curse',
    title: 'Break the Mountain Curse',
    blurb: 'Two bell shards lie in the pass. Carry both to the summit bell and ring it.',
    clue: 'The curse breaks only at the summit bell, rung with both its shards. No shortcut will do.',
  },
  {
    kind: 'beast',
    title: 'Drive Out the Ridge Beast',
    blurb: 'A beast nests on the summit. Drive it out, then come home.',
    clue: 'The Ridge Beast holds the summit shrine. Nothing else up there matters until it is gone.',
  },
];

// A torn map in region 4 lies: it names the wrong region for the goal.
const FALSE_CLUE = 'A torn map claims the goal lies in region 7. It is wrong.';

export const EVENT_NONE = 0;
export const EVENT_OVER = 1;
export const EVENT_QUEST = 2;
export const EVENT_CHANGED = 4;

function regionOrigin(region) {
  const col = (region - 1) % 3;
  const row = Math.floor((region - 1) / 3);
  return { x: 1 + col * (RW + 1), y: 1 + row * (RH + 1) };
}

export function regionAt(x, y) {
  if (x < 1 || y < 1 || x >= MAP_W - 1 || y >= MAP_H - 1) return 0;
  const col = Math.floor((x - 1) / (RW + 1));
  const row = Math.floor((y - 1) / (RH + 1));
  return row * 3 + col + 1;
}

function regionCentre(region) {
  const o = regionOrigin(region);
  return { x: o.x + Math.floor(RW / 2), y: o.y + Math.floor(RH / 2) };
}

function randomFloorCell(random, region, grid, taken) {
  const o = regionOrigin(region);
  for (let tries = 0; tries < 60; tries += 1) {
    const x = o.x + random.int(1, RW - 2);
    const y = o.y + random.int(1, RH - 2);
    const key = `${x},${y}`;
    if (grid[y][x] === TILE.FLOOR && !taken.has(key)) {
      taken.add(key);
      return { x, y };
    }
  }
  return null;
}

export function createWorld(random, seed) {
  const grid = [];
  for (let y = 0; y < MAP_H; y += 1) grid.push(new Array(MAP_W).fill(TILE.ROCK));

  // Carve the nine regions out of the rock, each with its own ground.
  for (let region = 1; region <= 9; region += 1) {
    const o = regionOrigin(region);
    for (let y = o.y; y < o.y + RH; y += 1) {
      for (let x = o.x; x < o.x + RW; x += 1) grid[y][x] = TILE.FLOOR;
    }
  }

  // Cut a winding trail through the regions, one cell wide, so the route
  // reads on the map; the trail is the spine every climb follows.
  for (let i = 0; i < ROUTE.length - 1; i += 1) {
    const a = regionCentre(ROUTE[i]);
    const b = regionCentre(ROUTE[i + 1]);
    let x = a.x;
    let y = a.y;
    while (x !== b.x) {
      grid[y][x] = TILE.TRAIL;
      x += Math.sign(b.x - x);
    }
    while (y !== b.y) {
      grid[y][x] = TILE.TRAIL;
      y += Math.sign(b.y - y);
    }
    grid[y][x] = TILE.TRAIL;
  }

  // Open a door in each shared wall, and lay the gated tile in it: the four
  // gates are the only way along the route, and each asks for its gear. The
  // gate sits exactly where the trail crosses the wall — the trail is the
  // spine, so there is no way around it.
  for (const gate of GATES) {
    const a = regionOrigin(gate.a);
    const sameRow = Math.floor((gate.a - 1) / 3) === Math.floor((gate.b - 1) / 3);
    if (sameRow) {
      // Neighbours side by side: the trail crosses their shared wall on the
      // row's centre line.
      const wallX = Math.min(a.x, regionOrigin(gate.b).x) + RW;
      const y = a.y + Math.floor(RH / 2);
      grid[y][wallX] = gate.tile;
    } else {
      // Neighbours one above the other: the trail crosses on the column's
      // centre line.
      const wallY = Math.min(a.y, regionOrigin(gate.b).y) + RH;
      const x = a.x + Math.floor(RW / 2);
      grid[wallY][x] = gate.tile;
    }
  }

  // Dress the regions: pines in the foothills, a stream across region 3,
  // snow and cold ground high up. Pines block movement; the stream does not.
  const taken = new Set();
  for (let region = 1; region <= 9; region += 1) {
    const o = regionOrigin(region);
    const pines = region <= 3 ? random.int(4, 8) : region <= 6 ? random.int(2, 4) : 0;
    for (let i = 0; i < pines; i += 1) {
      const cell = randomFloorCell(random, region, grid, taken);
      if (cell) grid[cell.y][cell.x] = TILE.PINE;
    }
  }
  {
    const o = regionOrigin(3);
    const sx = o.x + random.int(4, RW - 5);
    for (let y = o.y; y < o.y + RH; y += 1) {
      if (grid[y][sx] === TILE.FLOOR) grid[y][sx] = TILE.STREAM;
    }
  }

  // Base camp in region 1, campfires to warm up at, the shrine and bell on
  // the summit in region 9.
  const camp = regionCentre(1);
  grid[camp.y][camp.x] = TILE.CAMP;
  const fireRegions = [1, 4, 7];
  for (const region of fireRegions) {
    const cell = randomFloorCell(random, region, grid, taken);
    if (cell) grid[cell.y][cell.x] = TILE.FIRE;
  }
  const shrine = regionCentre(9);
  grid[shrine.y][shrine.x] = TILE.SHRINE;
  grid[shrine.y][shrine.x + 2] = TILE.BELL;

  const quest = QUESTS[seed % QUESTS.length];
  const items = [];
  const enemies = [];

  // Gear waits where the climb will find it, one region before its gate.
  for (const [key, region] of Object.entries(GEAR_HOME)) {
    const cell = randomFloorCell(random, region, grid, taken);
    if (cell) items.push({ x: cell.x, y: cell.y, kind: 'gear', gear: key, ch: GEAR[key].ch });
  }

  // Rations and torches are scattered along the trail for the hungry and cold.
  for (let i = 0; i < 5; i += 1) {
    const region = ROUTE[random.int(0, ROUTE.length - 1)];
    const cell = randomFloorCell(random, region, grid, taken);
    if (cell) items.push({ x: cell.x, y: cell.y, kind: 'ration', ch: '+' });
  }
  for (let i = 0; i < 3; i += 1) {
    const region = ROUTE[random.int(1, ROUTE.length - 1)];
    const cell = randomFloorCell(random, region, grid, taken);
    if (cell) items.push({ x: cell.x, y: cell.y, kind: 'torch', ch: '!' });
  }

  // The quest's own objects: the idol in the shrine, two bell shards, or the
  // beast itself. The clue waits in region 2; the lying map in region 4.
  if (quest.kind === 'relic') {
    items.push({ x: shrine.x, y: shrine.y, kind: 'idol', ch: '*' });
  } else if (quest.kind === 'curse') {
    for (const region of [6, 8]) {
      const cell = randomFloorCell(random, region, grid, taken);
      if (cell) items.push({ x: cell.x, y: cell.y, kind: 'shard', ch: 'x' });
    }
  } else {
    enemies.push({
      x: shrine.x + 1, y: shrine.y, kind: 'beast', ch: 'B',
      hp: 20, maxHp: 20, attack: 5, winded: 0, aim: 0, aimDx: 0, aimDy: 0,
    });
  }
  {
    const cell = randomFloorCell(random, 2, grid, taken);
    if (cell) items.push({ x: cell.x, y: cell.y, kind: 'clue', ch: '?' });
  }
  {
    const cell = randomFloorCell(random, 4, grid, taken);
    if (cell) items.push({ x: cell.x, y: cell.y, kind: 'falseclue', ch: '?' });
  }

  // The mountain's residents: goats low down, wolves in the middle, wraiths
  // high up where the cold bites.
  const spawn = (kind, region, hp, attack) => {
    const cell = randomFloorCell(random, region, grid, taken);
    if (!cell) return;
    enemies.push({
      x: cell.x, y: cell.y, kind, ch: kind === 'goat' ? 'g' : kind === 'wolf' ? 'w' : 's',
      hp, maxHp: hp, attack, winded: 0, aim: 0, aimDx: 0, aimDy: 0,
    });
  };
  spawn('goat', 2, 6, 5);
  spawn('goat', 3, 6, 5);
  spawn('goat', 3, 6, 5);
  spawn('wolf', 4, 8, 3);
  spawn('wolf', 5, 8, 3);
  spawn('wolf', 6, 8, 3);
  spawn('wraith', 7, 10, 1);
  spawn('wraith', 8, 10, 1);

  const state = {
    seed,
    rng: createRandom((seed ^ 0x9e3779b9) >>> 0),
    grid,
    items,
    enemies,
    quest: { ...quest, done: false },
    player: {
      x: camp.x, y: camp.y - 1, hp: PLAYER.hp, maxHp: PLAYER.hp,
      warmth: PLAYER.warmth, maxWarmth: PLAYER.maxWarmth,
      gear: new Set(), torches: 0, rations: 0, shards: 0, hasIdol: false,
    },
    camp: { x: camp.x, y: camp.y },
    shrine: { x: shrine.x, y: shrine.y },
    bell: { x: shrine.x + 2, y: shrine.y },
    clueFound: false,
    falseClueFound: false,
    objectiveDone: false,
    changed: false,
    turns: 0,
    outcome: 'playing',
    cause: '',
    log: [`Seed ${seed}. ${quest.title}.`],
    best: 0,
  };
  return state;
}

/** What blocks a step, and what the player needs to make it. */
export function walkBlock(state, x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return 'the edge of the world';
  const tile = state.grid[y][x];
  const gear = state.player.gear;
  if (tile === TILE.ROCK) return 'solid rock';
  if (tile === TILE.PINE) return 'a pine';
  if (tile === TILE.ICE && !gear.has('crampons')) return 'slick ice — crampons are needed';
  if (tile === TILE.DARK && !gear.has('lantern')) return 'darkness — a lantern is needed';
  if (tile === TILE.CLIFF && !gear.has('rope')) return 'a sheer drop — a rope is needed';
  if (tile === TILE.STORM && !gear.has('cloak')) return 'a howling storm — a storm cloak is needed';
  // Rubble never bars the way outright: without a pickaxe it is climbed over
  // at the cost of scraped hands and 3 HP, so a careless climber can still
  // get home, hurt. With a pickaxe it is cleared for free.
  return null;
}

function enemyAt(state, x, y) {
  return state.enemies.find((e) => e.x === x && e.y === y && e.hp > 0) ?? null;
}

function log(state, message) {
  state.log.push(message);
  if (state.log.length > 5) state.log.shift();
}

function finishRun(state, outcome, cause) {
  state.outcome = outcome;
  state.cause = cause;
}

/** The pass changes behind the climber once the summit goal is done. */
function changePass(state) {
  state.changed = true;
  // Rockfall seals the four gated crossings the climber came through: each
  // gate tile becomes rubble, passable at a cost without a pickaxe.
  for (const gate of GATES) {
    const a = regionOrigin(gate.a);
    const sameRow = Math.floor((gate.a - 1) / 3) === Math.floor((gate.b - 1) / 3);
    for (let i = 0; i < MAP_H; i += 1) {
      for (let j = 0; j < MAP_W; j += 1) {
        if (state.grid[i][j] !== gate.tile) continue;
        if (sameRow && i >= a.y && i < a.y + RH) state.grid[i][j] = TILE.RUBBLE;
        if (!sameRow && j >= a.x && j < a.x + RW) state.grid[i][j] = TILE.RUBBLE;
      }
    }
  }
  // A goat-track opens: a new gap in the wall between regions 4 and 8,
  // cutting the long way home short.
  const o4 = regionOrigin(4);
  const trackX = o4.x + 10;
  const wallY = o4.y + RH;
  state.grid[wallY][trackX] = TILE.TRAIL;
  // Fresh wolves move into the middle pass, and the cold bites twice as fast.
  const taken = new Set(state.enemies.map((e) => `${e.x},${e.y}`));
  for (const region of [5, 6]) {
    const cell = randomFloorCell(state.rng, region, state.grid, taken);
    if (cell) {
      state.enemies.push({
        x: cell.x, y: cell.y, kind: 'wolf', ch: 'w',
        hp: 8, maxHp: 8, attack: 3, winded: 0, aim: 0, aimDx: 0, aimDy: 0,
      });
    }
  }
  log(state, 'The mountain answers: rockfall seals the trail behind you, a goat-track opens low down, and fresh wolves move in.');
}

function checkObjective(state) {
  const p = state.player;
  const q = state.quest;
  if (state.objectiveDone) return;
  if (q.kind === 'relic' && p.hasIdol) {
    state.objectiveDone = true;
  } else if (q.kind === 'curse' && p.shards >= 2 && state.grid[p.y][p.x] === TILE.BELL) {
    state.objectiveDone = true;
    log(state, 'The summit bell rings out. The curse breaks like ice in spring.');
  } else if (q.kind === 'beast' && !state.enemies.some((e) => e.kind === 'beast' && e.hp > 0)) {
    state.objectiveDone = true;
  }
  if (state.objectiveDone) {
    log(state, 'Goal done. Now get back to base camp — the pass will not stay as you left it.');
    changePass(state);
  }
}

function pickUp(state) {
  const p = state.player;
  const index = state.items.findIndex((it) => it.x === p.x && it.y === p.y);
  if (index < 0) return;
  const item = state.items[index];
  state.items.splice(index, 1);
  if (item.kind === 'gear') {
    p.gear.add(item.gear);
    log(state, `Picked up ${GEAR[item.gear].name} — ${GEAR[item.gear].text}.`);
  } else if (item.kind === 'ration') {
    p.rations += 1;
    log(state, 'Picked up a ration (+). Eat it with E when hurt.');
  } else if (item.kind === 'torch') {
    p.torches += 1;
    log(state, 'Picked up a torch (!). Wave it with T to drive wolves off.');
  } else if (item.kind === 'idol') {
    p.hasIdol = true;
    log(state, 'The Sunstone Idol is yours. It is warm as a coal.');
  } else if (item.kind === 'shard') {
    p.shards += 1;
    log(state, `A bell shard (${p.shards}/2). One more, then the summit bell.`);
  } else if (item.kind === 'clue') {
    state.clueFound = true;
    log(state, 'An old climber’s journal: the true clue is yours.');
  } else if (item.kind === 'falseclue') {
    state.falseClueFound = true;
    log(state, FALSE_CLUE);
  }
}

function playerAttack(state, foe) {
  const p = state.player;
  let damage = PLAYER.attack;
  if (foe.winded > 0) damage *= 2;
  foe.hp -= damage;
  if (foe.hp <= 0) {
    log(state, `You strike the ${foe.kind} down (${damage}).`);
    if (foe.kind === 'beast') log(state, 'The Ridge Beast is driven out!');
  } else {
    log(state, `You hit the ${foe.kind} for ${damage} (${foe.hp} left).`);
  }
}

function foeStep(state, foe, dx, dy) {
  const nx = foe.x + dx;
  const ny = foe.y + dy;
  if (walkBlock(state, nx, ny)) return false;
  if (enemyAt(state, nx, ny)) return false;
  if (state.player.x === nx && state.player.y === ny) return false;
  foe.x = nx;
  foe.y = ny;
  return true;
}

function foesAct(state) {
  const p = state.player;
  for (const foe of state.enemies) {
    if (foe.hp <= 0) continue;
    if (foe.winded > 0) {
      foe.winded -= 1;
      continue;
    }
    const dx = Math.sign(p.x - foe.x);
    const dy = Math.sign(p.y - foe.y);
    const dist = Math.abs(p.x - foe.x) + Math.abs(p.y - foe.y);
    const adjacent = dist === 1;

    if (foe.kind === 'goat') {
      if (foe.aim) {
        // The charge, telegraphed last turn: rush three cells along the line.
        // A charge leaves the goat winded for a turn — step in and punish it.
        for (let step = 0; step < 3; step += 1) {
          const nx = foe.x + foe.aimDx;
          const ny = foe.y + foe.aimDy;
          if (walkBlock(state, nx, ny) || enemyAt(state, nx, ny)) break;
          foe.x = nx;
          foe.y = ny;
          if (foe.x === p.x && foe.y === p.y) {
            p.hp -= foe.attack;
            log(state, `The goat charges into you! -${foe.attack} HP. Step aside next time it lowers its horns.`);
            break;
          }
        }
        foe.aim = 0;
        foe.winded = 1;
        continue;
      }
      if (adjacent) {
        p.hp -= 2;
        log(state, 'The goat butts you. -2 HP.');
        continue;
      }
      // Lower the horns when the climber stands in a straight line nearby.
      if ((foe.x === p.x || foe.y === p.y) && dist <= 4 && dist > 1) {
        foe.aim = 1;
        foe.aimDx = foe.x === p.x ? 0 : dx;
        foe.aimDy = foe.y === p.y ? 0 : dy;
        log(state, 'The goat lowers its horns and paws the ground — it will charge!');
        continue;
      }
      // Otherwise drift toward the climber, or wander.
      if (!foeStep(state, foe, dx, 0) && !foeStep(state, foe, 0, dy)) {
        foeStep(state, foe, state.rng.next() < 0.5 ? 1 : -1, 0);
      }
      continue;
    }

    if (foe.kind === 'wolf') {
      if (adjacent) {
        p.hp -= foe.attack;
        foe.winded = 1;
        log(state, `The wolf bites. -${foe.attack} HP. It is winded now — strike back hard.`);
        continue;
      }
      if (dist <= 6) {
        if (Math.abs(p.x - foe.x) > Math.abs(p.y - foe.y)) {
          if (!foeStep(state, foe, dx, 0)) foeStep(state, foe, 0, dy);
        } else if (!foeStep(state, foe, 0, dy)) foeStep(state, foe, dx, 0);
      } else if (state.rng.next() < 0.3) {
        foeStep(state, foe, state.rng.next() < 0.5 ? 1 : -1, 0);
      }
      continue;
    }

    if (foe.kind === 'wraith') {
      if (adjacent) {
        p.hp -= foe.attack;
        p.warmth = Math.max(0, p.warmth - 1);
        log(state, 'The wraith’s cold sinks into you. -1 HP, -1 warmth. Fire drives it back.');
        continue;
      }
      // Fire hurts wraiths that stand beside it.
      const nearFire = [
        [1, 0], [-1, 0], [0, 1], [0, -1],
      ].some(([ox, oy]) => state.grid[foe.y + oy]?.[foe.x + ox] === TILE.FIRE);
      if (nearFire) {
        foe.hp -= 4;
        if (foe.hp <= 0) log(state, 'The campfire’s light burns the wraith away.');
        continue;
      }
      if (dist <= 5) {
        if (!foeStep(state, foe, dx, 0)) foeStep(state, foe, 0, dy);
      }
      continue;
    }

    if (foe.kind === 'beast') {
      if (adjacent) {
        p.hp -= foe.attack;
        log(state, `The Ridge Beast mauls you. -${foe.attack} HP.`);
        continue;
      }
      if (dist <= 8) {
        if (!foeStep(state, foe, dx, 0)) foeStep(state, foe, 0, dy);
      }
      continue;
    }
  }
  state.enemies = state.enemies.filter((e) => e.hp > 0);
}

function coldTick(state) {
  const p = state.player;
  const region = regionAt(p.x, p.y);
  const coldGround = region >= 7 || state.grid[p.y][p.x] === TILE.STREAM;
  const every = state.changed ? 4 : COLD_EVERY;
  if (coldGround && state.turns % every === 0) {
    p.warmth = Math.max(0, p.warmth - 1);
    if (p.warmth === 0) {
      p.hp -= 1;
      if (state.turns % (every * 2) === 0) log(state, 'You are freezing. Find a campfire or finish the climb.');
    }
  }
}

/**
 * One keyboard turn. `cmd` is { type: 'move', dx, dy }, { type: 'wait' },
 * { type: 'rest' }, { type: 'torch' } or { type: 'eat' }. Returns an event
 * bitmask; the run's outcome lands on state.outcome.
 */
export function turn(state, cmd) {
  if (state.outcome !== 'playing') return EVENT_OVER;
  const p = state.player;
  let events = EVENT_NONE;

  if (cmd.type === 'move') {
    const nx = p.x + cmd.dx;
    const ny = p.y + cmd.dy;
    const foe = enemyAt(state, nx, ny);
    if (foe) {
      playerAttack(state, foe);
    } else {
      const block = walkBlock(state, nx, ny);
      if (block) {
        log(state, `Blocked: ${block}.`);
      } else {
        const tile = state.grid[ny][nx];
        p.x = nx;
        p.y = ny;
        if (tile === TILE.RUBBLE) {
          if (p.gear.has('pickaxe')) {
            state.grid[ny][nx] = TILE.FLOOR;
            log(state, 'You clear the rubble with your pickaxe.');
          } else {
            state.grid[ny][nx] = TILE.FLOOR;
            p.hp -= 3;
            log(state, 'You scramble over sharp rubble. -3 HP — a pickaxe would have cleared it.');
          }
        }
        pickUp(state);
      }
    }
  } else if (cmd.type === 'wait') {
    log(state, 'You wait, listening to the mountain.');
  } else if (cmd.type === 'rest') {
    if (state.grid[p.y][p.x] === TILE.FIRE || state.grid[p.y][p.x] === TILE.CAMP) {
      p.warmth = Math.min(p.maxWarmth, p.warmth + FIRE_WARMTH);
      p.hp = Math.min(p.maxHp, p.hp + FIRE_HEAL);
      log(state, 'You rest by the fire. Warmth and strength return.');
    } else {
      log(state, 'Nothing to rest by here — find a campfire (f) or base camp (C).');
      return events;
    }
  } else if (cmd.type === 'torch') {
    if (p.torches <= 0) {
      log(state, 'No torch to wave.');
      return events;
    }
    p.torches -= 1;
    let driven = 0;
    for (const foe of state.enemies) {
      if (foe.kind !== 'wolf' || foe.hp <= 0) continue;
      const dist = Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y);
      if (dist <= 3) {
        driven += 1;
        const dx = Math.sign(foe.x - p.x);
        const dy = Math.sign(foe.y - p.y);
        foeStep(state, foe, dx, 0);
        foeStep(state, foe, dx, 0);
        foeStep(state, foe, 0, dy);
      }
    }
    log(state, driven > 0 ? `You wave the torch — ${driven} wolf${driven > 1 ? 'ves' : ''} back off.` : 'You wave the torch, but no wolf is near.');
  } else if (cmd.type === 'eat') {
    if (p.rations <= 0) {
      log(state, 'No rations left.');
      return events;
    }
    if (p.hp >= p.maxHp) {
      log(state, 'You are already hale. Save the ration.');
      return events;
    }
    p.rations -= 1;
    p.hp = Math.min(p.maxHp, p.hp + 8);
    log(state, 'You eat a ration. +8 HP.');
  }

  state.turns += 1;
  checkObjective(state);
  if (state.objectiveDone && state.changed) events |= EVENT_CHANGED;
  if (state.outcome === 'playing') foesAct(state);
  coldTick(state);

  // Coming home with the goal done is the win; dying anywhere is the end.
  if (p.hp <= 0) {
    p.hp = 0;
    finishRun(state, 'dead', 'The mountain keeps another climber.');
    events |= EVENT_OVER;
  } else if (state.objectiveDone && state.grid[p.y][p.x] === TILE.CAMP) {
    finishRun(state, 'won', 'You come down the mountain with the goal done, alive, as the old climbers do.');
    events |= EVENT_OVER;
  }
  if (state.objectiveDone && !state.quest.done) {
    state.quest.done = true;
    events |= EVENT_QUEST;
  }
  return events;
}

/** A breadth-first path from the player to a tile, through what the player
 * can walk today. Used by the screenshot autopilot, never by the player. */
export function findPath(state, tx, ty) {
  const start = { x: state.player.x, y: state.player.y };
  const key = (x, y) => `${x},${y}`;
  const prev = new Map();
  const seen = new Set([key(start.x, start.y)]);
  const queue = [start];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === tx && cur.y === ty) {
      const path = [];
      let node = cur;
      while (!(node.x === start.x && node.y === start.y)) {
        path.unshift(node);
        node = prev.get(key(node.x, node.y));
      }
      return path;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (seen.has(key(nx, ny))) continue;
      if (walkBlock(state, nx, ny)) continue;
      if (enemyAt(state, nx, ny) && !(nx === tx && ny === ty)) continue;
      seen.add(key(nx, ny));
      prev.set(key(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}
