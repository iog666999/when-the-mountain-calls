// The screenshot scenes behind ?shot=start|play|return|end. Each one plays the real
// rules forward from a fresh world with a deterministic autopilot (breadth-first
// paths to the next objective, strike/shove/torch choices in encounters, herbs
// when hurt), so the frame is what a real run looks like and the same seed
// always gives the same frame.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const MAX_STEPS = 900;

function nearestItem(world, kind, gear) {
  const s = world.state;
  // Already have it: the leg is done, not blocked.
  if (kind === 'gear' && gear && s.player.gear.includes(gear)) return { x: s.player.x, y: s.player.y };
  if (kind === 'clue' && s.clueFound) return { x: s.player.x, y: s.player.y };
  let best = null;
  let bestDist = Infinity;
  for (const it of s.items) {
    if (it.kind !== kind) continue;
    if (gear && it.gear !== gear) continue;
    const d = Math.max(Math.abs(it.x - s.player.x), Math.abs(it.y - s.player.y));
    if (d < bestDist) { bestDist = d; best = it; }
  }
  return best;
}

function nearestEnemy(world) {
  const s = world.state;
  let best = null;
  let bestDist = Infinity;
  for (const e of s.enemies) {
    const d = Math.max(Math.abs(e.x - s.player.x), Math.abs(e.y - s.player.y));
    if (d < bestDist) { bestDist = d; best = e; }
  }
  return best;
}

/** One autopilot turn toward `target` ({x,y} or null). Returns 'arrived' | 'blocked' | 'ok'. */
function stepToward(world, target) {
  const s = world.state;
  if (s.phase === 'won' || s.phase === 'dead') return 'ok';
  if (s.encounter) {
    const e = s.encounter.enemy;
    let choice = 1;
    if (s.player.hp <= 14 && e.kind === 'wolf' && s.player.gear.includes('torch') && s.player.torch > 0) choice = 3;
    else if (s.player.hp <= 12 && s.player.stamina >= 2) choice = 2;
    world.resolveEncounter(choice);
    return 'ok';
  }
  if (s.player.hp <= 14 && s.player.herbs > 0) {
    world.useHerb();
    return 'ok';
  }
  // Never walk past a foe that is already on you: turn and fight it. A foe
  // left standing hits you every turn you spend walking away from it.
  const adjacent = s.enemies.find((e) => Math.max(Math.abs(e.x - s.player.x), Math.abs(e.y - s.player.y)) === 1);
  if (adjacent) {
    world.movePlayer(Math.sign(adjacent.x - s.player.x), Math.sign(adjacent.y - s.player.y));
    return 'ok';
  }
  // Hurt and out of herbs: detour to the nearest herb patch first.
  if (s.player.hp <= 14 && s.player.herbs === 0) {
    const herb = nearestItem(world, 'herb');
    if (herb) {
      const path = world.findPath(s.player.x, s.player.y, herb.x, herb.y);
      if (path && path.length > 0) {
        const [nx, ny] = path[0];
        world.movePlayer(Math.sign(nx - s.player.x), Math.sign(ny - s.player.y));
        return 'ok';
      }
    }
  }
  if (!target) return 'blocked';
  if (s.player.x === target.x && s.player.y === target.y) return 'arrived';
  const path = world.findPath(s.player.x, s.player.y, target.x, target.y);
  if (!path || path.length === 0) return 'blocked';
  const [nx, ny] = path[0];
  world.movePlayer(Math.sign(nx - s.player.x), Math.sign(ny - s.player.y));
  return 'ok';
}

/** Drive the autopilot at `targetFn` until it arrives, is blocked, or steps run out. */
function runTo(world, targetFn, maxSteps = MAX_STEPS) {
  for (let i = 0; i < maxSteps; i += 1) {
    const s = world.state;
    if (s.phase === 'won' || s.phase === 'dead') return 'done';
    const target = targetFn(world);
    if (!target) return 'blocked';
    const res = stepToward(world, target);
    if (res === 'arrived') return 'arrived';
    if (res === 'blocked') return 'blocked';
  }
  return 'steps';
}

function questTarget(world) {
  const s = world.state;
  if (s.questDone) return { x: s.player.x, y: s.player.y };
  const item = s.items.find((it) => it.kind === 'target');
  if (item) return item;
  const beast = s.enemies.find((e) => e.kind === 'beast');
  return beast || null;
}

/** Play the whole quest, then walk home. Returns 'won' | 'dead' | 'blocked'. */
function playFullRun(world) {
  // Rope route: torch -> clue -> rope -> summit -> home. Fall back to the
  // crampons route (lantern -> crampons -> summit) if a leg is blocked.
  const legs = [
    () => nearestItem(world, 'gear', 'torch'),
    () => nearestItem(world, 'clue'),
    () => nearestItem(world, 'gear', 'rope'),
    () => nearestItem(world, 'gear', 'sword'),
    () => questTarget(world),
  ];
  for (const leg of legs) {
    const res = runTo(world, leg);
    if (world.state.phase === 'won' || world.state.phase === 'dead') return world.state.phase;
    if (res === 'blocked') break;
  }
  if (!world.state.questDone) {
    const legsB = [
      () => nearestItem(world, 'gear', 'lantern'),
      () => nearestItem(world, 'gear', 'crampons'),
      () => questTarget(world),
    ];
    for (const leg of legsB) {
      const res = runTo(world, leg);
      if (world.state.phase === 'won' || world.state.phase === 'dead') return world.state.phase;
      if (res === 'blocked') break;
    }
  }
  if (!world.state.questDone) return 'blocked';
  const home = runTo(world, () => world.state.start, MAX_STEPS);
  if (world.state.phase === 'won') return 'won';
  if (world.state.phase === 'dead') return 'dead';
  return home === 'blocked' ? 'blocked' : 'steps';
}

export function stageShot(name, world) {
  if (name === 'play') {
    runTo(world, () => nearestItem(world, 'gear', 'torch'));
    runTo(world, () => nearestItem(world, 'clue'));
    // Walk up to the nearest wolf and bump it, so the encounter menu is open.
    for (let i = 0; i < 300 && !world.state.encounter; i += 1) {
      const s = world.state;
      if (s.phase === 'won' || s.phase === 'dead') break;
      const wolf = nearestEnemy(world);
      if (!wolf) break;
      if (Math.max(Math.abs(wolf.x - s.player.x), Math.abs(wolf.y - s.player.y)) === 1) {
        world.movePlayer(Math.sign(wolf.x - s.player.x), Math.sign(wolf.y - s.player.y));
        break;
      }
      const res = stepToward(world, wolf);
      if (res === 'blocked') break;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'return') {
    return stageReturn(world);
  }
  if (name === 'end') {
    playFullRun(world);
    return { screen: world.state.phase === 'won' || world.state.phase === 'dead' ? SCREEN_OVER : SCREEN_PLAY };
  }
  return { screen: SCREEN_TITLE };
}

// A dedicated return staging used when playFullRun would finish the run: play
// the quest, then take only a few steps home so the changed pass is visible.
export function stageReturn(world) {
  const legs = [
    () => nearestItem(world, 'gear', 'torch'),
    () => nearestItem(world, 'clue'),
    () => nearestItem(world, 'gear', 'rope'),
    () => nearestItem(world, 'gear', 'sword'),
    () => questTarget(world),
  ];
  for (const leg of legs) {
    const res = runTo(world, leg);
    if (world.state.phase === 'dead') return { screen: SCREEN_OVER };
    if (res === 'blocked') break;
  }
  if (!world.state.questDone) {
    for (const leg of [
      () => nearestItem(world, 'gear', 'lantern'),
      () => nearestItem(world, 'gear', 'crampons'),
      () => questTarget(world),
    ]) {
      const res = runTo(world, leg);
      if (world.state.phase === 'dead') return { screen: SCREEN_OVER };
      if (res === 'blocked') break;
    }
  }
  if (!world.state.questDone) return { screen: SCREEN_PLAY };
  // A dozen steps home: far enough to show the sealed road, the new crack
  // and the storm, still far from Base Camp.
  for (let i = 0; i < 12; i += 1) {
    const s = world.state;
    if (s.phase === 'won' || s.phase === 'dead') break;
    stepToward(world, s.start);
  }
  return { screen: SCREEN_PLAY };
}
