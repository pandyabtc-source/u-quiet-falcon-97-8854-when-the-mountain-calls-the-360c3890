// Boot and the one loop: the game moves between four screens — title, play,
// won and dead — and every keypress is one turn of the climb.
//
// ?seed=N fixes the mountain. ?shot=start|play|return|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import { createWorld, turn } from './world.js';
import { ACTION_CONFIRM, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
let world = createWorld(createRandom(seed), seed);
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
    // Storage can be off (private windows): the best climb then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen);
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
  world.best = best;

  // Screen readers (and anyone watching the page's text) hear the screen
  // changes and each turn's news.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world = createWorld(createRandom(seed), seed);
    world.best = best;
    screen = SCREEN_PLAY;
    announce(`Playing. ${world.quest.title}`);
  }

  function endGame() {
    screen = world.outcome === 'won' ? SCREEN_WON : SCREEN_OVER;
    if (world.outcome === 'won' && (best === 0 || world.turns < best)) {
      best = world.turns;
      world.best = best;
      saveBest(best);
    }
    announce(world.outcome === 'won' ? `You came home in ${world.turns} turns.` : `Dead after ${world.turns} turns. ${world.cause}`);
  }

  function frame() {
    requestAnimationFrame(frame);
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && screen !== SCREEN_PLAY) startGame();
    if (screen !== SCREEN_PLAY) {
      renderer.draw(world, screen);
      return;
    }
    for (const cmd of input.takeCommands()) {
      turn(world, cmd);
      if (world.outcome !== 'playing') {
        endGame();
        break;
      }
    }
    announce(world.log[world.log.length - 1] ?? '');
    renderer.draw(world, screen);
  }

  announce('When the Mountain Calls. Press Enter or click to climb.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
