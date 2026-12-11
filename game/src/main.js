// Boot and the one loop: the game is turn-based, so the loop renders every frame
// and applies at most one queued move (or menu choice) per frame. Screens:
// title, play, paused, game over.
//
// ?seed=N fixes the mountain. ?shot=start|play|return|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_HERB, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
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
    // Storage can be off (private windows): the best run then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw({ world }, scene.screen);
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
  // Read-only handle for automated checks (screenshots, tests): never written by the game.
  window.__mountain = {
    get world() { return world; },
    get screen() { return screen; },
  };

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world = createWorld(createRandom(seed), seed);
    screen = SCREEN_PLAY;
    announce(`Playing. ${world.state.quest.name}.`);
  }

  function endRun() {
    screen = SCREEN_OVER;
    if (world.state.phase === 'won' && world.state.turns < best || best === 0) {
      if (world.state.phase === 'won') {
        best = world.state.turns;
        saveBest(best);
      }
    }
    announce(world.state.phase === 'won' ? `Victory in ${world.state.turns} turns.` : 'You died. The run ends.');
  }

  function frame() {
    requestAnimationFrame(frame);
    const actions = input.takeActions();
    const choice = input.takeChoice();
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) startGame();
    } else if (screen === SCREEN_OVER) {
      if (actions & (ACTION_RESTART | ACTION_CONFIRM)) startGame();
    } else if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) screen = SCREEN_PLAY;
    } else if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (world.state.encounter) {
        if (choice >= 1 && choice <= 4) {
          world.resolveEncounter(choice);
          if (world.state.phase === 'won' || world.state.phase === 'dead') endRun();
        }
      } else if (actions & ACTION_HERB) {
        world.useHerb();
        if (world.state.phase === 'dead') endRun();
      } else if (input.hasDirection()) {
        const [dx, dy] = input.takeDirection();
        world.movePlayer(dx, dy);
        if (world.state.phase === 'won' || world.state.phase === 'dead') endRun();
      }
    }
    renderer.draw({ world }, screen);
  }

  announce('When the Mountain Calls. Press Space or click to climb.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
