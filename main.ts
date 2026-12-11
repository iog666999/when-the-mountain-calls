// When the Mountain Calls — the hand-in script.
//
// The roguelike is the static site in game/ beside this file: index.html
// plus its modules, plain files a browser loads offline, no build step,
// no network, no libraries. This script only packs the entry up for the
// judge: it copies game/ and screenshots/ into the hand-in folder and
// asks the vendored make.fun library to write dossier.json there, the
// summary the judge reads.
//
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// In the grader the hand-in folder is /output.

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as url from 'node:url';
import * as dossierLib from './vendor/makefun-game.ts';

const sourceDir = path.dirname(url.fileURLToPath(import.meta.url));
const handInDir = process.env['MAKEFUN_OUTPUT_DIR'] || '/output';

// The scorer's caps for this bounty: the text cap shapes the dossier's
// bytes; the rest refuse an entry the scorer would refuse (more than
// 4 screenshots or one over 256 KiB; game/ over 993 entries or 48 MiB
// in all; a path under game/ over 1000 bytes).
const caps: dossierLib.DossierCaps = { text_max_bytes: 163840, screenshots: { max: 4, max_bytes: 262144 }, game_max_files: 993, game_max_bytes: 50331648, game_path_max_bytes: 1000 };

function packEntry(): void {
  fs.mkdirSync(handInDir, { recursive: true });
  fs.cpSync(path.join(sourceDir, 'game'), path.join(handInDir, 'game'), { recursive: true });
  fs.mkdirSync(path.join(handInDir, 'screenshots'), { recursive: true });
  const shotSource = path.join(sourceDir, 'screenshots');
  if (fs.existsSync(shotSource)) {
    fs.cpSync(shotSource, path.join(handInDir, 'screenshots'), { recursive: true });
  }
  try {
    fs.writeFileSync(path.join(handInDir, 'dossier.json'), dossierLib.buildDossier(handInDir, caps));
  } catch (error) {
    if (error instanceof dossierLib.DossierError) {
      console.error('main.ts: dossier.json was not written; buildDossier refused this entry:');
      for (const problem of listRefusals(handInDir)) {
        console.error(`  ${problem}`);
      }
      console.error(`(buildDossier stopped at the first refusal: ${error.message})`);
      process.exit(1);
    }
    throw error;
  }
}

// Every refusal buildDossier would make of the hand-in folder, one line
// each: buildDossier itself stops at the first, so this walks the same
// ground again to name them all. It reads only directory listings, file
// sizes and the first 8 bytes of each screenshot.
function listRefusals(handIn: string): string[] {
  const problems: string[] = [];
  const fmt = (n: number): string => n.toLocaleString('en-US');
  const gameDir = path.join(handIn, 'game');
  let gameInfo: fs.Stats | undefined;
  try {
    gameInfo = fs.statSync(gameDir);
  } catch {
    gameInfo = undefined;
  }
  if (gameInfo === undefined || !gameInfo.isDirectory()) {
    problems.push('game/ is missing or is not a directory (the entry is a folder of static files, index.html at its root)');
  } else {
    const seen: { rel: string; bytes: number; folder: boolean }[] = [];
    const queue: string[] = [''];
    while (queue.length > 0) {
      const rel = queue.pop() as string;
      const abs = rel === '' ? gameDir : path.join(gameDir, rel);
      let kids: fs.Dirent[] = [];
      let listedOk = true;
      try {
        kids = fs.readdirSync(abs, { withFileTypes: true });
      } catch {
        problems.push(`game/${rel === '' ? '' : `${rel}/`} cannot be listed`);
        listedOk = false;
      }
      if (listedOk) for (const kid of kids) {
        const childRel = rel === '' ? kid.name : `${rel}/${kid.name}`;
        const childAbs = path.join(gameDir, childRel);
        const info = fs.lstatSync(childAbs);
        if (info.isDirectory()) {
          seen.push({ rel: childRel, bytes: 0, folder: true });
          queue.push(childRel);
        } else if (info.isSymbolicLink()) {
          problems.push(`game/${childRel} is a link, not a plain file`);
        } else if (info.isFile()) {
          seen.push({ rel: childRel, bytes: info.size, folder: false });
        } else {
          problems.push(`game/${childRel} is neither a plain file nor a directory`);
        }
        if (Buffer.byteLength(childRel) > dossierLib.GAME_PATH_MAX_BYTES) {
          problems.push(`game/${childRel} has a path of ${fmt(Buffer.byteLength(childRel))} bytes, over the cap of ${fmt(dossierLib.GAME_PATH_MAX_BYTES)}`);
        }
      }
    }
    const gameFiles = seen.filter((e) => !e.folder);
    const gameBytes = gameFiles.reduce((sum, e) => sum + e.bytes, 0);
    const fileCap = caps.game_max_files ?? Number.POSITIVE_INFINITY;
    if (seen.length > fileCap) {
      problems.push(`game/ holds ${fmt(seen.length)} entries, over the cap of ${fmt(fileCap)}`);
    }
    const byteCap = caps.game_max_bytes ?? Number.POSITIVE_INFINITY;
    if (gameBytes > byteCap) {
      const biggest = [...gameFiles].sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((e) => `${e.rel} (${fmt(e.bytes)} bytes)`);
      problems.push(`game/ files total ${fmt(gameBytes)} bytes, over the cap of ${fmt(byteCap)}; the largest: ${biggest.join(', ')}`);
    }
    const indexEntry = gameFiles.find((e) => e.rel === 'index.html');
    if (indexEntry === undefined) {
      problems.push('game/index.html is missing (the page a browser opens, at the root of game/)');
    } else if (indexEntry.bytes > dossierLib.INDEX_HTML_MAX_BYTES) {
      problems.push(`game/index.html is ${fmt(indexEntry.bytes)} bytes, over the cap of ${fmt(dossierLib.INDEX_HTML_MAX_BYTES)}`);
    }
  }
  const shotsDir = path.join(handIn, 'screenshots');
  let shotsInfo: fs.Stats | undefined;
  try {
    shotsInfo = fs.statSync(shotsDir);
  } catch {
    shotsInfo = undefined;
  }
  if (shotsInfo === undefined || !shotsInfo.isDirectory()) {
    problems.push('screenshots/ is missing or is not a directory (it holds the PNG or JPEG screenshots; the first by name is the cover)');
  } else {
    const names: string[] = [];
    for (const entry of fs.readdirSync(shotsDir, { withFileTypes: true })) {
      if (entry.isFile() && entry.name[0] !== '.') names.push(entry.name);
    }
    names.sort();
    if (names.length === 0) {
      problems.push('screenshots/ holds no image files');
    }
    const shotCap = Math.min(caps.screenshots?.max ?? dossierLib.DOSSIER_MAX_IMAGES, dossierLib.DOSSIER_MAX_IMAGES);
    const shotByteCap = Math.min(caps.screenshots?.max_bytes ?? dossierLib.DOSSIER_MAX_BYTES, dossierLib.DOSSIER_MAX_BYTES);
    if (names.length > shotCap) {
      problems.push(`screenshots/ holds ${names.length} files, over the cap of ${shotCap}: ${names.join(', ')}`);
    }
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of names) {
      const shotPath = path.join(shotsDir, name);
      const shotBytes = fs.statSync(shotPath).size;
      if (shotBytes > shotByteCap) {
        problems.push(`screenshots/${name} is ${fmt(shotBytes)} bytes, over the cap of ${fmt(shotByteCap)}`);
      }
      const head = fs.readFileSync(shotPath).subarray(0, 8);
      const jpegMagic = head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!head.equals(pngMagic) && !jpegMagic) {
        problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
      }
      const nameOk = name.length >= 1 && name.length <= 128 && !name.startsWith('.') && !name.startsWith('-') && /^[A-Za-z0-9._-]+$/.test(name);
      if (!nameOk) {
        problems.push(`screenshots/${name} has a name outside the allowed letters, digits and . _ -`);
      }
    }
  }
  return problems;
}

packEntry();
