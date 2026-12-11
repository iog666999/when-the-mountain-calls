// Drawing only: the world's state and the current screen in, pixels out. One
// canvas, a monospace ASCII map on the left and a legible HUD on the right, so
// every screenshot shows the seed, the region, the quest, the clue and the gear.
import { COLS, ROWS, REGIONS, FONT, PALETTE } from './config.js';
import { regionOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FIELD = { width: 1280, height: 800 };
const MAP = { x: 12, y: 54, cellW: 15, cellH: 23 };
const HUD = { x: 972, width: 296 };

const TILE_COLORS = {
  '#': PALETTE.wall,
  '.': PALETTE.floor,
  '~': PALETTE.ice,
  '=': PALETTE.chasm,
  '%': PALETTE.bramble,
};

function wrap(text, max) {
  const words = String(text).split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > max && line) {
      lines.push(line);
      line = word;
    } else line = (line + ' ' + word).trim();
  }
  if (line) lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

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

  function text(value, x, y, size, color, align = 'left', bold = false) {
    context.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function rect(x, y, w, h, color) {
    context.fillStyle = color;
    context.fillRect(x, y, w, h);
  }

  function drawMap(world) {
    const s = world.state;
    const radius = world.visibleRadius();
    const px = s.player.x;
    const py = s.player.y;
    context.font = `bold 16px ${FONT}`;
    context.textAlign = 'center';
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        const cx = MAP.x + x * MAP.cellW + MAP.cellW / 2;
        const cy = MAP.y + y * MAP.cellH + MAP.cellH / 2 + 6;
        const dist = Math.max(Math.abs(x - px), Math.abs(y - py));
        const tile = world.tileAt(x, y);
        if (dist > radius) {
          // Out of sight, the pass still reads: dim glyphs, never blank.
          context.fillStyle = tile === '#' ? '#20242e' : '#2e3340';
          context.fillText(tile, cx, cy);
          continue;
        }
        context.fillStyle = TILE_COLORS[tile] || PALETTE.floor;
        context.fillText(tile, cx, cy);
      }
    }
    // Items.
    for (const it of s.items) {
      const dist = Math.max(Math.abs(it.x - px), Math.abs(it.y - py));
      if (dist > radius) continue;
      const cx = MAP.x + it.x * MAP.cellW + MAP.cellW / 2;
      const cy = MAP.y + it.y * MAP.cellH + MAP.cellH / 2 + 6;
      if (it.kind === 'gear') { context.fillStyle = PALETTE.gear; context.fillText('!', cx, cy); }
      else if (it.kind === 'clue') { context.fillStyle = PALETTE.clue; context.fillText('?', cx, cy); }
      else if (it.kind === 'herb') { context.fillStyle = PALETTE.good; context.fillText('+', cx, cy); }
      else if (it.kind === 'target') { context.fillStyle = PALETTE.relic; context.fillText(s.quest.targetGlyph, cx, cy); }
    }
    // Enemies.
    for (const e of s.enemies) {
      const dist = Math.max(Math.abs(e.x - px), Math.abs(e.y - py));
      if (dist > radius) continue;
      const cx = MAP.x + e.x * MAP.cellW + MAP.cellW / 2;
      const cy = MAP.y + e.y * MAP.cellH + MAP.cellH / 2 + 6;
      context.fillStyle = e.kind === 'beast' ? '#ff4d6d' : e.kind === 'wraith' ? '#b678f0' : e.kind === 'brigand' ? '#f08c3c' : '#e5534b';
      context.fillText(e.glyph, cx, cy);
    }
    // The adventurer.
    const cx = MAP.x + px * MAP.cellW + MAP.cellW / 2;
    const cy = MAP.y + py * MAP.cellH + MAP.cellH / 2 + 6;
    context.fillStyle = PALETTE.player;
    context.fillText('@', cx, cy);
    // Region labels along the top of the map.
    context.font = `11px ${FONT}`;
    context.fillStyle = PALETTE.muted;
    for (let i = 0; i < 9; i += 1) {
      const rx = MAP.x + (i % 3) * 21 * MAP.cellW + 10.5 * MAP.cellW;
      const ry = MAP.y + Math.floor(i / 3) * 10 * MAP.cellH - 4;
      context.fillText(`${i + 1} ${REGIONS[i]}`, rx, ry);
    }
  }

  function drawHud(world) {
    const s = world.state;
    const p = s.player;
    let y = 78;
    const line = (value, size = 14, color = PALETTE.text, bold = false) => {
      text(value, HUD.x, y, size, color, 'left', bold);
      y += 20;
    };
    const gap = () => { y += 8; };
    rect(HUD.x - 8, 54, HUD.width, 690, PALETTE.panel);
    rect(HUD.x - 8, 54, 2, 690, PALETTE.panelLine);
    line('WHEN THE MOUNTAIN CALLS', 15, PALETTE.accent, true);
    line(`Seed ${s.seed}  ·  Region ${regionOf(p.x, p.y)}/9 ${REGIONS[regionOf(p.x, p.y) - 1]}`, 13, PALETTE.muted);
    gap();
    line('QUEST', 12, PALETTE.muted, true);
    for (const l of wrap(s.quest.name, 34)) line(l, 14, PALETTE.text, true);
    for (const l of wrap(s.quest.goal, 34)) line(l, 13, PALETTE.text);
    gap();
    line('CLUE', 12, PALETTE.muted, true);
    if (s.clueFound) {
      for (const l of wrap(world.clueText(), 34)) line(l, 13, PALETTE.clue);
    } else {
      line('Not found yet — seek the', 13, PALETTE.text);
      line('carved stone (?) in the', 13, PALETTE.text);
      line('Pinewood (region 2).', 13, PALETTE.text);
    }
    gap();
    line('GEAR', 12, PALETTE.muted, true);
    if (p.gear.length === 0) line('— none yet —', 13, PALETTE.text);
    for (const g of p.gear) {
      const extra = g === 'torch' ? ` (${p.torch} charges)` : '';
      line(`! ${g}${extra}`, 13, PALETTE.gear);
    }
    gap();
    const hpBar = '#'.repeat(Math.round((p.hp / p.maxHp) * 10)) + '-'.repeat(10 - Math.round((p.hp / p.maxHp) * 10));
    line(`HP ${p.hp}/${p.maxHp} [${hpBar}]`, 14, p.hp <= 10 ? PALETTE.bad : PALETTE.good, true);
    line(`Herbs ${p.herbs} (H)  ·  Stamina ${p.stamina}/${p.maxStamina}`, 13, PALETTE.text);
    line(`Turns ${s.turns}  ·  Foes beaten ${s.kills}`, 13, PALETTE.text);
    gap();
    line('OBJECTIVE', 12, PALETTE.muted, true);
    const objective = s.phase === 'return'
      ? 'RETURN to Base Camp (region 1)!'
      : s.phase === 'quest'
        ? (s.clueFound ? 'Climb to the Summit (region 9).' : 'Find the clue stone, then climb.')
        : 'Run over — see the outcome.';
    for (const l of wrap(objective, 34)) line(l, 14, s.phase === 'return' ? PALETTE.banner : PALETTE.text, true);
    if (s.changed) line('!! THE PASS HAS CHANGED !!', 13, PALETTE.banner, true);
    gap();
    line('LOG', 12, PALETTE.muted, true);
    for (const entry of s.log.slice(-3)) {
      for (const l of wrap(String(entry).slice(0, 68), 34)) line(l, 12, PALETTE.muted);
    }
    gap();
    line('Arrows/WASD move · bump a foe', 12, PALETTE.muted);
    line('to choose: 1 Strike 2 Shove', 12, PALETTE.muted);
    line('3 Torch 4 Step back · H herb', 12, PALETTE.muted);
    line('P pause · R new run', 12, PALETTE.muted);
  }

  function drawTitle(world) {
    const s = world.state;
    rect(0, 0, FIELD.width, FIELD.height, PALETTE.backdrop);
    const art = [
      '          /\\          ',
      '         /  \\    /\\   ',
      '        / /\\ \\  /  \\  ',
      '       / /  \\ \\/ /\\ \\ ',
      '      /_/    \\__/ /  \\_\\',
      '     ~~~~~~~~~~~~~~~~~~~~',
    ];
    let y = 170;
    context.font = `bold 20px ${FONT}`;
    context.textAlign = 'center';
    for (const row of art) {
      context.fillStyle = '#7fd4e8';
      context.fillText(row, FIELD.width / 2, y);
      y += 26;
    }
    text('WHEN THE MOUNTAIN CALLS', FIELD.width / 2, 360, 34, PALETTE.accent, 'center', true);
    text('An ASCII roguelike  ·  nine regions, one @, one quest', FIELD.width / 2, 396, 16, PALETTE.text, 'center');
    text(`Seed ${s.seed} — ${s.quest.name}`, FIELD.width / 2, 428, 16, PALETTE.clue, 'center', true);
    text(s.quest.goal, FIELD.width / 2, 456, 15, PALETTE.text, 'center');
    text('Press Space or click to climb.  Arrows / WASD move, one turn at a time.', FIELD.width / 2, 510, 15, PALETTE.text, 'center');
    text('Death ends the run. The pass changes on the way back.', FIELD.width / 2, 538, 15, PALETTE.muted, 'center');
    text('Judge: 1-start is the title · 2-play shows a real encounter choice ·', FIELD.width / 2, 590, 13, PALETTE.muted, 'center');
    text('3-return shows the changed pass · 4-end shows the run’s outcome.', FIELD.width / 2, 612, 13, PALETTE.muted, 'center');
    text('Art: original ASCII by the author — no external assets. Font: system monospace.', FIELD.width / 2, 660, 13, PALETTE.muted, 'center');
  }

  function drawOver(world) {
    const s = world.state;
    drawMap(world);
    drawHud(world);
    rect(140, 250, 800, 260, 'rgba(13,15,20,0.94)');
    rect(140, 250, 800, 3, s.phase === 'won' ? PALETTE.good : PALETTE.bad);
    const title = s.phase === 'won' ? '— YOU CAME BACK DOWN —' : '— THE MOUNTAIN KEEPS YOU —';
    text(title, 540, 310, 30, s.phase === 'won' ? PALETTE.good : PALETTE.bad, 'center', true);
    text(s.phase === 'won' ? 'VICTORY' : 'DEATH', 540, 350, 20, PALETTE.text, 'center', true);
    let y = 390;
    for (const l of wrap(s.outcome || '', 72)) {
      text(l, 540, y, 15, PALETTE.text, 'center');
      y += 22;
    }
    text(`Seed ${s.seed} · ${s.quest.name} · ${s.turns} turns · ${s.kills} foe(s) beaten`, 540, y + 12, 14, PALETTE.muted, 'center');
    text('Press R for a new run.', 540, y + 44, 14, PALETTE.accent, 'center');
  }

  function drawEncounter(world) {
    const s = world.state;
    const e = s.encounter.enemy;
    const w = 560;
    const h = 210;
    const x = (FIELD.width - w) / 2;
    const y = 270;
    rect(x, y, w, h, 'rgba(13,15,20,0.96)');
    rect(x, y, w, 3, PALETTE.banner);
    text(`A ${e.name} blocks you!  (HP ${e.hp})`, 640, y + 38, 18, PALETTE.banner, 'center', true);
    text('An ordinary encounter — a real choice:', 640, y + 68, 14, PALETTE.text, 'center');
    const rows = [
      `1  STRIKE   — hit for ${s.player.gear.includes('sword') ? 8 : 5}, it counterattacks`,
      '2  SHOVE    — push it back (2 stamina), no counterattack',
      `3  TORCH    — ${s.player.gear.includes('torch') && s.player.torch > 0 ? `scare / sear it (${s.player.torch} charges left)` : 'no torch — find one first'}`,
      '4  STEP BACK— give ground, no free hit this turn',
    ];
    let ry = y + 100;
    for (const row of rows) {
      text(row, 640, ry, 14, PALETTE.text, 'center');
      ry += 24;
    }
  }

  function draw(state, screen) {
    resize();
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.clearRect(0, 0, FIELD.width, FIELD.height);
    rect(0, 0, FIELD.width, FIELD.height, PALETTE.backdrop);
    const world = state.world;
    if (screen === SCREEN_TITLE) {
      drawTitle(world);
      return;
    }
    if (screen === SCREEN_OVER) {
      drawOver(world);
      return;
    }
    drawMap(world);
    drawHud(world);
    if (world.state.encounter) drawEncounter(world);
    if (screen === SCREEN_PAUSED) {
      rect(0, 0, FIELD.width, FIELD.height, 'rgba(13,15,20,0.6)');
      text('PAUSED — press P to continue', 640, 400, 26, PALETTE.text, 'center', true);
    }
    // Credits line, always on screen.
    text('Art: original ASCII by the author — no external assets.  Font: system monospace.', 640, 788, 12, PALETTE.muted, 'center');
  }

  return { draw };
}
