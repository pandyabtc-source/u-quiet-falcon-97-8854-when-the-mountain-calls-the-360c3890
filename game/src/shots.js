// The screenshot scenes behind ?shot=start|play|return|end. Each one plays the
// real rules forward from a fresh world, steered by a small autopilot that
// walks the route, gathers the gear its gates ask for, fights what stands
// next to it and comes home — so every frame is what a real climb looks
// like, and the same seed always gives the same frame.

import { findPath, regionAt, turn, walkBlock } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './render.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const ROUTE = [1, 2, 3, 6, 5, 4, 7, 8, 9];
const CENTRES = { 1: [11, 6], 2: [32, 6], 3: [53, 6], 4: [11, 18], 5: [32, 18], 6: [53, 18], 7: [11, 30], 8: [32, 30], 9: [53, 30] };

function foeAt(state, x, y) {
  return state.enemies.find((e) => e.x === x && e.y === y && e.hp > 0) ?? null;
}

function nearestItem(state, kinds) {
  const p = state.player;
  let best = null;
  let bestDist = Infinity;
  for (const item of state.items) {
    if (!kinds.includes(item.kind)) continue;
    const dist = Math.abs(item.x - p.x) + Math.abs(item.y - p.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = item;
    }
  }
  return best;
}

/** Where the autopilot is headed next: the quest's goal first — and when a
 * gate shuts the goal away, the nearest gear that opens a way. Judging by
 * the next region alone makes the climb dither on a border: a region's
 * centre can be reachable while the goal past it is not. */
function chooseTarget(state) {
  const p = state.player;
  if (state.objectiveDone) return { x: state.camp.x, y: state.camp.y };
  // The true clue first: it is early, in region 2, and the panel shows it.
  if (!state.clueFound) {
    const clue = nearestItem(state, ['clue']);
    if (clue && findPath(state, clue.x, clue.y)) return clue;
  }
  // A hurt climber with no food goes for a ration before the next fight.
  if (p.hp <= 16 && p.rations === 0) {
    const ration = nearestItem(state, ['ration']);
    if (ration && findPath(state, ration.x, ration.y)) return ration;
  }
  let goal = null;
  if (state.quest.kind === 'relic') {
    goal = { x: state.shrine.x, y: state.shrine.y };
  } else if (state.quest.kind === 'curse') {
    if (p.shards < 2) goal = nearestItem(state, ['shard']);
    if (!goal) goal = { x: state.bell.x, y: state.bell.y };
  } else {
    const beast = state.enemies.find((e) => e.kind === 'beast' && e.hp > 0);
    goal = beast ? { x: beast.x, y: beast.y } : { x: state.shrine.x, y: state.shrine.y };
  }
  if (goal && findPath(state, goal.x, goal.y)) return goal;
  // The goal is shut behind a gate: fetch the nearest gear that opens a way.
  const gear = nearestItem(state, ['gear']);
  if (gear && findPath(state, gear.x, gear.y)) return gear;
  // Nothing reachable: walk on to the next region along the route and hope.
  const region = regionAt(p.x, p.y) || 1;
  const at = ROUTE.indexOf(region);
  const next = ROUTE[Math.min(at + 1, ROUTE.length - 1)];
  const o = CENTRES[next];
  return { x: o[0], y: o[1] };
}

/** The nearest campfire or base camp the player can walk to, or null. */
function nearestFire(state) {
  const p = state.player;
  const fires = [];
  for (let y = 0; y < state.grid.length; y += 1) {
    for (let x = 0; x < state.grid[y].length; x += 1) {
      if (state.grid[y][x] === 'f' || state.grid[y][x] === 'C') {
        fires.push({ x, y, dist: Math.abs(x - p.x) + Math.abs(y - p.y) });
      }
    }
  }
  fires.sort((a, b) => a.dist - b.dist);
  for (const fire of fires.slice(0, 4)) {
    const path = findPath(state, fire.x, fire.y);
    if (path) return { fire, path };
  }
  return null;
}

/** A sidestep onto a free, walkable cell, or null when the way is shut. */
function sidestep(state, dx, dy) {
  const p = state.player;
  const nx = p.x + dx;
  const ny = p.y + dy;
  if (walkBlock(state, nx, ny)) return null;
  if (foeAt(state, nx, ny)) return null;
  return { type: 'move', dx, dy };
}

/** One careful turn: heal, rest, strike what stands next to the climber,
 * sidestep a goat that has lowered its horns, else walk the path. Exported
 * so a test harness can play a whole climb with it. */
export function carefulTurn(state) {
  const p = state.player;
  if (p.hp <= 10 && p.rations > 0) return { type: 'eat' };
  // Sidestep first: a goat that has lowered its horns charges next turn,
  // and trading blows with it in its line is how climbers die.
  for (const foe of state.enemies) {
    if (foe.kind !== 'goat' || !foe.aim || foe.hp <= 0) continue;
    if (foe.aimDx !== 0 && p.y === foe.y) {
      const step = sidestep(state, 0, 1) ?? sidestep(state, 0, -1);
      if (step) return step;
    }
    if (foe.aimDy !== 0 && p.x === foe.x) {
      const step = sidestep(state, 1, 0) ?? sidestep(state, -1, 0);
      if (step) return step;
    }
  }
  // Fight before resting: a foe standing next to the climber is not a
  // fireside chat, and resting through its bites is how climbs stall.
  for (const [dx, dy] of DIRS) {
    const foe = foeAt(state, p.x + dx, p.y + dy);
    if (foe) return { type: 'move', dx, dy };
  }
  const tile = state.grid[p.y][p.x];
  if ((tile === 'f' || tile === 'C') && (p.hp < p.maxHp || p.warmth < p.maxWarmth)) return { type: 'rest' };
  // Hurt and far from a fight: detour to the nearest fire before pushing on.
  if (p.hp <= 14) {
    const found = nearestFire(state);
    if (found && found.path.length > 0) {
      const step = found.path[0];
      return { type: 'move', dx: step.x - p.x, dy: step.y - p.y };
    }
  }
  // A hurt climber waves a torch rather than trading bites with a wolf.
  if (p.hp <= 18 && p.torches > 0) {
    const wolfNear = DIRS.some(([dx, dy]) => {
      const foe = foeAt(state, p.x + dx, p.y + dy);
      return foe && foe.kind === 'wolf';
    });
    if (wolfNear) return { type: 'torch' };
  }
  const target = chooseTarget(state);
  const path = findPath(state, target.x, target.y);
  if (!path || path.length === 0) return { type: 'wait' };
  const step = path[0];
  return { type: 'move', dx: step.x - p.x, dy: step.y - p.y };
}

/** One reckless turn: never fight, never heal, walk straight at the nearest
 * foe — and when one stands next to the climber, stand there and take it.
 * The mountain keeps climbers like this. */
function recklessTurn(state) {
  const p = state.player;
  for (const [dx, dy] of DIRS) {
    if (foeAt(state, p.x + dx, p.y + dy)) return { type: 'wait' };
  }
  let best = null;
  let bestDist = Infinity;
  for (const foe of state.enemies) {
    if (foe.hp <= 0) continue;
    const dist = Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = foe;
    }
  }
  const target = best ?? { x: state.shrine.x, y: state.shrine.y };
  const path = findPath(state, target.x, target.y);
  if (!path || path.length === 0) return { type: 'wait' };
  const step = path[0];
  return { type: 'move', dx: step.x - p.x, dy: step.y - p.y };
}

/**
 * Play `state` forward to the named scene and return the screen to draw over
 * it. start: the title over a fresh climb. play: mid-climb, beside a foe.
 * return: the goal done, a few turns into the changed pass home. end: a
 * reckless climb, played until the mountain ends it.
 */
export function stageShot(name, state) {
  if (name === 'play') {
    for (let i = 0; i < 120; i += 1) {
      if (state.outcome !== 'playing') break;
      // Stop beside a foe, mid-encounter, with a choice to make.
      const near = DIRS.some(([dx, dy]) => foeAt(state, state.player.x + dx, state.player.y + dy));
      if (near && state.turns > 12) break;
      turn(state, carefulTurn(state));
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'return') {
    for (let i = 0; i < 1500; i += 1) {
      if (state.outcome !== 'playing' || state.objectiveDone) break;
      turn(state, carefulTurn(state));
    }
    if (state.objectiveDone && state.outcome === 'playing') {
      for (let i = 0; i < 14; i += 1) {
        if (state.outcome !== 'playing') break;
        turn(state, carefulTurn(state));
      }
    }
    return { screen: state.outcome === 'won' ? SCREEN_WON : state.outcome === 'dead' ? SCREEN_OVER : SCREEN_PLAY };
  }
  if (name === 'end') {
    for (let i = 0; i < 1500; i += 1) {
      if (state.outcome !== 'playing') break;
      turn(state, recklessTurn(state));
    }
    return { screen: state.outcome === 'won' ? SCREEN_WON : state.outcome === 'dead' ? SCREEN_OVER : SCREEN_PLAY };
  }
  return { screen: SCREEN_TITLE };
}
