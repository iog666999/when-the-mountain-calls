// The mountain: nine seeded regions, one quest, gear-gated dangers, enemies that
// act once per player turn, and a pass that changes behind you on the way back.
// Tiles: '#' rock wall, '.' floor, '~' ice (needs Crampons), '=' chasm (needs Rope),
// '%' bramble (needs Torch to burn through), '+' herbs, '?' clue stone.
import { COLS, ROWS, REGION_W, REGION_H, REGIONS, QUESTS, ENEMIES, PLAYER } from './config.js';
import { createRandom, pick, range } from './random.js';

export const EVENT_MOVED = 1;
export const EVENT_ENCOUNTER = 2;
export const EVENT_BLOCKED = 4;
export const EVENT_QUEST_DONE = 8;
export const EVENT_WON = 16;
export const EVENT_DEAD = 32;
export const EVENT_PICKUP = 64;

const DARK_REGION = 6; // Old Mine (region 7): dark without a Lantern.

function regionIndex(x, y) {
  const c = Math.min(2, Math.floor(x / REGION_W));
  const r = Math.min(2, Math.floor(y / REGION_H));
  return r * 3 + c;
}

export function regionOf(x, y) {
  return regionIndex(x, y) + 1;
}

export function createWorld(rand, seed) {
  const questId = ['relic', 'curse', 'beast'][seed % 3];
  const quest = QUESTS[questId];
  const tiles = [];
  for (let y = 0; y < ROWS; y += 1) tiles.push(new Array(COLS).fill('#'));

  const regionRect = (i) => ({
    x0: (i % 3) * REGION_W,
    y0: Math.floor(i / 3) * REGION_H,
  });

  // Carve the nine region floors.
  for (let i = 0; i < 9; i += 1) {
    const { x0, y0 } = regionRect(i);
    for (let y = y0 + 1; y < y0 + REGION_H - 1; y += 1) {
      for (let x = x0 + 1; x < x0 + REGION_W - 1; x += 1) tiles[y][x] = '.';
    }
  }
  // Gates between neighbouring regions.
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 2; c += 1) {
      const y = r * REGION_H + 5;
      const x = c * REGION_W + REGION_W - 1;
      tiles[y][x] = '.';
      tiles[y][x + 1] = '.';
    }
  }
  for (let r = 0; r < 2; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      const x = c * REGION_W + 10;
      const y = r * REGION_H + REGION_H - 1;
      tiles[y][x] = '.';
      tiles[y + 1][x] = '.';
    }
  }
  // Rock pillars inside regions (never on a gate row/column or a start/goal cell).
  const forbidden = new Set(['5,5', '10,5', '31,5', '52,5', '10,15', '31,15', '52,15', '10,25', '31,25', '52,25', '5,15', '5,25', '15,5', '15,15', '15,25']);
  for (let i = 0; i < 9; i += 1) {
    const { x0, y0 } = regionRect(i);
    let placed = 0;
    let guard = 0;
    while (placed < 5 && guard < 200) {
      guard += 1;
      const x = x0 + 2 + Math.floor(rand() * 17);
      const y = y0 + 2 + Math.floor(rand() * 6);
      if (forbidden.has(`${x},${y}`) || tiles[y][x] !== '.') continue;
      tiles[y][x] = '#';
      placed += 1;
    }
  }

  const start = { x: 10, y: 5 }; // Base Camp, region 1.
  const summit = { x: 52, y: 25 }; // The Summit, region 9.

  // Summit approaches, each gated by one piece of gear:
  // west gate (from The Crag, region 6) is an ice bridge; south gate (from
  // Storm Ridge, region 8) is a chasm. The other route stays open either way.
  const westGate = [{ x: 41, y: 25 }, { x: 42, y: 25 }, { x: 43, y: 25 }];
  const southGate = [{ x: 52, y: 19 }, { x: 52, y: 20 }, { x: 52, y: 21 }];
  for (const t of westGate) tiles[t.y][t.x] = '~';
  for (const t of southGate) tiles[t.y][t.x] = '=';

  // A bramble thicket in the Wolf Den (region 3) and an ice pond in Icefall (region 4).
  for (const [x, y] of [[55, 4], [56, 4], [57, 4], [55, 5], [56, 5], [57, 5]]) tiles[y][x] = '%';
  for (const [x, y] of [[3, 13], [4, 13], [3, 14], [4, 14]]) tiles[y][x] = '~';

  // Gear, clue, herbs and the quest target, placed by the seed.
  function freeCell(region, avoid) {
    const { x0, y0 } = regionRect(region);
    for (let guard = 0; guard < 200; guard += 1) {
      const x = x0 + 2 + Math.floor(rand() * 17);
      const y = y0 + 2 + Math.floor(rand() * 6);
      if (tiles[y][x] !== '.' || (avoid && avoid.some((a) => a.x === x && a.y === y))) continue;
      if (x === start.x && y === start.y) continue;
      return { x, y };
    }
    return { x: x0 + 2, y: y0 + 2 };
  }

  const items = [];
  const gearSpots = {
    torch: freeCell(1), // Pinewood
    rope: freeCell(2), // Wolf Den, past the brambles
    lantern: freeCell(3), // Icefall
    sword: freeCell(4), // Old Shrine
    crampons: freeCell(6), // Old Mine
  };
  for (const [kind, at] of Object.entries(gearSpots)) {
    items.push({ kind: 'gear', gear: kind, x: at.x, y: at.y });
  }
  const clueAt = freeCell(1);
  items.push({ kind: 'clue', x: clueAt.x, y: clueAt.y });
  for (const region of [1, 4, 7]) {
    const at = freeCell(region);
    items.push({ kind: 'herb', x: at.x, y: at.y });
  }
  if (questId !== 'beast') {
    items.push({ kind: 'target', x: summit.x, y: summit.y });
  }

  // Enemies, seeded per region.
  const enemies = [];
  function spawn(kind, region, count) {
    for (let i = 0; i < count; i += 1) {
      const at = freeCell(region);
      const base = ENEMIES[kind];
      enemies.push({ kind, name: base.name, glyph: base.glyph, hp: base.hp, maxHp: base.hp, dmg: base.dmg, x: at.x, y: at.y, flee: 0 });
    }
  }
  spawn('wolf', 1, 2);
  spawn('wolf', 2, 2);
  spawn('brigand', 4, 2);
  spawn('brigand', 5, 1);
  spawn('wraith', 5, 1);
  spawn('wraith', 6, 2);
  spawn('wraith', 7, 2);
  if (questId === 'beast') {
    enemies.push({ kind: 'beast', name: 'Mountain Beast', glyph: 'X', hp: 20, maxHp: 20, dmg: 4, x: summit.x, y: summit.y, flee: 0 });
  } else {
    spawn('wraith', 8, 1);
  }

  const state = {
    seed,
    quest,
    tiles,
    start: { ...start },
    summit: { ...summit },
    player: { x: start.x, y: start.y, hp: PLAYER.hp, maxHp: PLAYER.hp, stamina: PLAYER.stamina, maxStamina: PLAYER.stamina, herbs: 1, torch: 0, gear: [] },
    enemies,
    items,
    turns: 0,
    kills: 0,
    phase: 'quest', // quest | return | won | dead
    clueFound: false,
    questDone: false,
    changed: false,
    storm: false,
    log: [
      `Seed ${seed} — ${quest.name}.`,
      'Find the clue stone in the Pinewood, then climb.',
    ],
    encounter: null, // { enemy } while the choice menu is open
    outcome: '',
  };

  function log(message) {
    state.log.push(message);
    if (state.log.length > 5) state.log.shift();
  }

  function hasGear(name) {
    return state.player.gear.includes(name);
  }

  function tileAt(x, y) {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return '#';
    return tiles[y][x];
  }

  function enemyAt(x, y) {
    return state.enemies.find((e) => e.x === x && e.y === y) || null;
  }

  function itemAt(x, y) {
    return state.items.find((it) => it.x === x && it.y === y) || null;
  }

  /** Why this tile cannot be entered, or null when it can. */
  function gateReason(x, y) {
    const t = tileAt(x, y);
    if (t === '#') return 'Solid rock.';
    if (t === '~' && !hasGear('crampons')) return 'Ice — you need CRAMPONS to cross.';
    if (t === '=' && !hasGear('rope')) return 'Chasm — you need ROPE to cross.';
    if (t === '%' && !hasGear('torch')) return 'Brambles block the way — a TORCH would burn them.';
    return null;
  }

  function walkable(x, y) {
    return gateReason(x, y) === null;
  }

  function burnBramble(x, y) {
    if (tileAt(x, y) === '%' && hasGear('torch') && state.player.torch > 0) {
      tiles[y][x] = '.';
      state.player.torch -= 1;
      log('The torch burns the brambles away.');
    }
  }

  function pickup() {
    const it = itemAt(state.player.x, state.player.y);
    if (!it) return 0;
    if (it.kind === 'gear') {
      state.player.gear.push(it.gear);
      if (it.gear === 'torch') state.player.torch = 6;
      log(`Picked up ${it.gear === 'sword' ? 'the Mountain Sword' : `the ${it.gear}`} — it ${ { rope: 'crosses chasms', crampons: 'crosses ice', torch: 'burns brambles (6 charges)', lantern: 'lights the dark Mine', sword: 'strikes for 7' }[it.gear] }.`);
      state.items.splice(state.items.indexOf(it), 1);
      return EVENT_PICKUP;
    }
    if (it.kind === 'herb') {
      state.player.herbs = Math.min(5, state.player.herbs + 1);
      log('Picked up herbs (+1). Press H to heal.');
      state.items.splice(state.items.indexOf(it), 1);
      return EVENT_PICKUP;
    }
    if (it.kind === 'clue') {
      state.clueFound = true;
      log(`CLUE: ${clueText()}`);
      state.items.splice(state.items.indexOf(it), 1);
      return EVENT_PICKUP;
    }
    if (it.kind === 'target') {
      completeQuest();
      state.items.splice(state.items.indexOf(it), 1);
      return EVENT_PICKUP | EVENT_QUEST_DONE;
    }
    return 0;
  }

  function clueText() {
    const route = 'West ice bridge needs CRAMPONS (Old Mine); south chasm needs ROPE (Wolf Den).';
    if (questId === 'relic') return `The Sun Relic waits on the Summit. ${route}`;
    if (questId === 'curse') return `The Cursed Altar stands on the Summit — strike it to break the curse. ${route}`;
    return `The Mountain Beast lairs on the Summit. ${route}`;
  }

  function completeQuest() {
    state.questDone = true;
    state.phase = 'return';
    log(state.quest.doneLine);
    changePass();
  }

  /** The return journey: the pass changes behind you. */
  function changePass() {
    state.changed = true;
    state.storm = true;
    // Avalanche seals both Summit approaches...
    for (const t of [...westGate, ...southGate]) tiles[t.y][t.x] = '#';
    // ...and a new crack opens from the Summit westward, one row lower.
    const crack = [{ x: 41, y: 27 }, { x: 42, y: 27 }, { x: 43, y: 27 }];
    for (const t of crack) tiles[t.y][t.x] = '.';
    log('THE PASS HAS CHANGED — avalanche seals the high road! A new crack opens below.');
    // Hungry things move into the changed pass.
    const spots = [freeCell(5), freeCell(7), freeCell(8)];
    const kinds = ['wolf', 'wraith', 'brigand'];
    spots.forEach((at, i) => {
      const base = ENEMIES[kinds[i]];
      enemies.push({ kind: kinds[i], name: `Hungry ${base.name}`, glyph: base.glyph, hp: base.hp + 2, maxHp: base.hp + 2, dmg: base.dmg + 1, x: at.x, y: at.y, flee: 0 });
    });
  }

  function checkDeath() {
    if (state.player.hp <= 0) {
      state.player.hp = 0;
      state.phase = 'dead';
      state.outcome = `Died in region ${regionOf(state.player.x, state.player.y)} (${REGIONS[regionIndex(state.player.x, state.player.y)]}) after ${state.turns} turns, ${state.kills} foe(s) beaten. The mountain keeps its call.`;
      log('You die. The run ends.');
      return EVENT_DEAD;
    }
    return 0;
  }

  function checkWin() {
    if (state.phase === 'return' && state.player.x === start.x && state.player.y === start.y) {
      state.phase = 'won';
      state.outcome = `${quest.name} — done in ${state.turns} turns, ${state.kills} foe(s) beaten, ${state.player.hp}/${state.player.maxHp} HP left. You came back down the mountain.`;
      log('You made it back to Base Camp. The run is won.');
      return EVENT_WON;
    }
    return 0;
  }

  function enemyTurn(skipEnemy) {
    for (let idx = 0; idx < state.enemies.length; idx += 1) {
      const e = state.enemies[idx];
      if (e === skipEnemy || e.hp <= 0) continue;
      // Brigands and wraiths are slow: they act every other turn.
      if ((e.kind === 'brigand' || e.kind === 'wraith') && (state.turns + idx) % 2 === 1) continue;
      if (e.flee > 0) {
        e.flee -= 1;
        stepAway(e, state.player.x, state.player.y);
        continue;
      }
      const dx = state.player.x - e.x;
      const dy = state.player.y - e.y;
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      if (dist === 1) {
        state.player.hp -= e.dmg;
        log(`${e.name} hits you for ${e.dmg}.`);
        const dead = checkDeath();
        if (dead) return dead;
      } else if (dist <= 5) {
        stepToward(e, state.player.x, state.player.y);
      }
    }
    return 0;
  }

  function stepToward(e, tx, ty) {
    const dx = Math.sign(tx - e.x);
    const dy = Math.sign(ty - e.y);
    const options = Math.abs(tx - e.x) >= Math.abs(ty - e.y)
      ? [[dx, 0], [0, dy], [dx, dy]]
      : [[0, dy], [dx, 0], [dx, dy]];
    for (const [sx, sy] of options) {
      if (sx === 0 && sy === 0) continue;
      const nx = e.x + sx;
      const ny = e.y + sy;
      if (!walkable(nx, ny) || enemyAt(nx, ny) || (nx === state.player.x && ny === state.player.y)) continue;
      e.x = nx;
      e.y = ny;
      return;
    }
  }

  function stepAway(e, fx, fy) {
    const dx = Math.sign(e.x - fx);
    const dy = Math.sign(e.y - fy);
    for (const [sx, sy] of [[dx, 0], [0, dy], [dx, dy], [-dx, 0], [0, -dy]]) {
      if (sx === 0 && sy === 0) continue;
      const nx = e.x + sx;
      const ny = e.y + sy;
      if (!walkable(nx, ny) || enemyAt(nx, ny) || (nx === state.player.x && ny === state.player.y)) continue;
      e.x = nx;
      e.y = ny;
      return;
    }
  }

  function shoveEnemy(e) {
    const dx = Math.sign(e.x - state.player.x);
    const dy = Math.sign(e.y - state.player.y);
    let moved = 0;
    for (let i = 0; i < 2; i += 1) {
      const nx = e.x + dx;
      const ny = e.y + dy;
      if (!walkable(nx, ny) || enemyAt(nx, ny) || (nx === state.player.x && ny === state.player.y)) {
        e.hp -= 4;
        log(`${e.name} slams into rock for 4.`);
        break;
      }
      e.x = nx;
      e.y = ny;
      moved += 1;
    }
    if (moved > 0) log(`You shove the ${e.name} back.`);
    if (e.hp <= 0) killEnemy(e);
  }

  function killEnemy(e) {
    state.enemies.splice(state.enemies.indexOf(e), 1);
    state.kills += 1;
    log(`${e.name} is beaten. (${state.kills} beaten)`);
    if (questId === 'beast' && e.kind === 'beast') completeQuest();
    else if (rand() < 0.25) {
      state.player.herbs = Math.min(5, state.player.herbs + 1);
      log('It drops herbs (+1).');
    }
  }

  /** One player turn: move, or open the encounter menu by bumping a foe. */
  function movePlayer(dx, dy) {
    if (state.phase === 'won' || state.phase === 'dead' || state.encounter) return 0;
    if (dx === 0 && dy === 0) return 0;
    const nx = state.player.x + dx;
    const ny = state.player.y + dy;
    const foe = enemyAt(nx, ny);
    if (foe) {
      state.encounter = { enemy: foe };
      log(`A ${foe.name} blocks you — choose: 1 Strike, 2 Shove, 3 Torch, 4 Step back.`);
      return EVENT_ENCOUNTER;
    }
    const reason = gateReason(nx, ny);
    if (reason) {
      log(reason);
      return EVENT_BLOCKED;
    }
    burnBramble(nx, ny);
    state.player.x = nx;
    state.player.y = ny;
    state.turns += 1;
    state.player.stamina = Math.min(state.player.maxStamina, state.player.stamina + 1);
    let events = EVENT_MOVED | pickup();
    events |= checkWin();
    if (state.phase === 'dead' || state.phase === 'won') return events;
    events |= enemyTurn(null);
    return events;
  }

  /** Answer the encounter menu (choice 1..4) for the foe in front of you. */
  function resolveEncounter(choice) {
    const enc = state.encounter;
    if (!enc) return 0;
    const e = enc.enemy;
    if (!state.enemies.includes(e)) { state.encounter = null; return 0; }
    state.encounter = null;
    state.turns += 1;
    let events = 0;
    let skipCounter = false;
    if (choice === 1) {
      if (state.player.stamina < 1) { log('Too tired to strike.'); return 0; }
      state.player.stamina -= 1;
      const dmg = hasGear('sword') ? PLAYER.swordStrike : PLAYER.strike;
      e.hp -= dmg;
      log(`You strike the ${e.name} for ${dmg}.`);
      if (e.hp <= 0) { killEnemy(e); skipCounter = true; }
    } else if (choice === 2) {
      if (state.player.stamina < 2) { log('Too tired to shove.'); return 0; }
      state.player.stamina -= 2;
      shoveEnemy(e);
      skipCounter = true;
    } else if (choice === 3) {
      if (!hasGear('torch') || state.player.torch <= 0) { log('No torch charge left.'); return 0; }
      state.player.torch -= 1;
      if (e.kind === 'wolf') {
        e.flee = 3;
        log('The torchlight sends the wolf fleeing!');
      } else if (e.kind === 'wraith') {
        e.hp -= 5;
        log(`The torch sears the ${e.name} for 5.`);
        if (e.hp <= 0) killEnemy(e);
      } else {
        e.hp -= 2;
        log(`The torch burns the ${e.name} for 2.`);
        if (e.hp <= 0) killEnemy(e);
      }
      skipCounter = true;
    } else if (choice === 4) {
      const dx = Math.sign(state.player.x - e.x);
      const dy = Math.sign(state.player.y - e.y);
      const nx = state.player.x + dx;
      const ny = state.player.y + dy;
      if (walkable(nx, ny) && !enemyAt(nx, ny)) {
        state.player.x = nx;
        state.player.y = ny;
        log('You step back.');
      } else {
        log('No room to step back.');
      }
      skipCounter = true;
    } else {
      return 0;
    }
    if (!skipCounter && state.enemies.includes(e) && Math.max(Math.abs(e.x - state.player.x), Math.abs(e.y - state.player.y)) === 1) {
      state.player.hp -= e.dmg;
      log(`${e.name} counterattacks for ${e.dmg}.`);
      const dead = checkDeath();
      if (dead) return EVENT_DEAD;
    }
    state.player.stamina = Math.min(state.player.maxStamina, state.player.stamina + 1);
    events |= checkWin();
    if (state.phase === 'dead' || state.phase === 'won') return events;
    events |= enemyTurn(e);
    return events;
  }

  function useHerb() {
    if (state.encounter || state.phase === 'won' || state.phase === 'dead') return 0;
    if (state.player.herbs <= 0) { log('No herbs left.'); return EVENT_BLOCKED; }
    if (state.player.hp >= state.player.maxHp) { log('Already at full health.'); return EVENT_BLOCKED; }
    state.player.herbs -= 1;
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 10);
    state.turns += 1;
    log(`You chew herbs (+10 HP, ${state.player.hp}/${state.player.maxHp}).`);
    return enemyTurn(null);
  }

  /** Breadth-first path over tiles the player can enter now; foes block, except `goal`. */
  function findPath(sx, sy, tx, ty) {
    const key = (x, y) => `${x},${y}`;
    const prev = new Map([[key(sx, sy), null]]);
    const queue = [[sx, sy]];
    while (queue.length > 0) {
      const [x, y] = queue.shift();
      if (x === tx && y === ty) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
        if (prev.has(key(nx, ny))) continue;
        if (!walkable(nx, ny)) continue;
        if (enemyAt(nx, ny) && !(nx === tx && ny === ty)) continue;
        prev.set(key(nx, ny), [x, y]);
        queue.push([nx, ny]);
      }
    }
    if (!prev.has(key(tx, ty))) return null;
    const path = [];
    let cur = [tx, ty];
    while (cur && !(cur[0] === sx && cur[1] === sy)) {
      path.unshift(cur);
      cur = prev.get(key(cur[0], cur[1]));
    }
    return path;
  }

  function visibleRadius() {
    const base = hasGear('lantern') ? 9 : 5;
    if (regionIndex(state.player.x, state.player.y) === DARK_REGION && !hasGear('lantern')) return 3;
    return state.storm ? Math.min(base, 6) : base;
  }

  return {
    state, log, hasGear, tileAt, enemyAt, itemAt, gateReason, walkable,
    regionOf, regionIndex, movePlayer, resolveEncounter, useHerb, findPath,
    visibleRadius, clueText,
    reset() {
      // A fresh world is built by createWorld; reset is kept for the starter's shape.
      return createWorld(createRandom(seed), seed);
    },
  };
}

// Re-exported for the autopilot: a fresh world from a seed.
export function worldFromSeed(seed) {
  return createWorld(createRandom(seed), seed);
}
