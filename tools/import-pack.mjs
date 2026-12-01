// Installs a purchased/licensed letter-sound pack into the app.
//
// 1. Put the pack's audio files in tools/pack/  (mp3, m4a, wav, ogg... any format)
// 2. Name them by letter: a.mp3, b.m4a, ... (case and extra words are OK:
//    "A.mp3", "Letter A.m4a", "short a.mp3", "a sound.wav" all map to "a").
//    For vowels, use the SHORT sound file (a as in apple).
// 3. From tools/ run:  node import-pack.mjs
//
// Each file is trimmed of silence, volume-matched, capped in length and saved
// as sounds/<letter>.mp3. The previous sounds are backed up to sounds/_backup/.
import ffmpegPath from "ffmpeg-static";
import { execFileSync, spawnSync } from "child_process";
import fs from "fs";
import path from "path";

const PACK = path.resolve("pack");
const OUT = path.resolve("../sounds");
const BACKUP = path.join(OUT, "_backup");
const MAX_SEC = 0.7;
const AUDIO = /\.(mp3|m4a|wav|ogg|oga|aac|flac|webm)$/i;

if (!fs.existsSync(PACK)) {
  fs.mkdirSync(PACK);
  console.log("Created tools/pack/. Put the letter sound files there and run again.");
  process.exit(0);
}

// Work out which letter a file is for.
const GROUPS = ["th", "sh", "ee", "oa", "ie", "ay", "oo", "uu", "or", "ar", "air", "ow", "er", "uh", "all", "ing", "ink"];
function letterOf(name) {
  const base = path.basename(name).replace(AUDIO, "").toLowerCase().trim();
  if (GROUPS.includes(base)) return base;               // th.mp3, sh.mp3, ee.mp3 ...
  if (/long/.test(base) || /soft/.test(base) || /name/.test(base)) return null; // skip long vowels / soft c,g / letter names
  const exact = base.match(/^([a-z])$/);
  if (exact) return exact[1];
  const m = base.match(/(?:^|[^a-z])([a-z])(?:[^a-z]|$)/);
  return m ? m[1] : null;
}

function duration(file) {
  const r = spawnSync(ffmpegPath, ["-hide_banner", "-i", file], { encoding: "utf8" });
  const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(r.stderr);
  return m ? +m[1] * 3600 + +m[2] * 60 + parseFloat(m[3]) : 0;
}

const files = fs.readdirSync(PACK).filter(f => AUDIO.test(f));
const picked = {};
const skipped = [];
for (const f of files) {
  const ch = letterOf(f);
  if (!ch) { skipped.push(f); continue; }
  if (picked[ch]) { skipped.push(`${f} (duplicate for "${ch}", kept ${picked[ch]})`); continue; }
  picked[ch] = f;
}

if (!Object.keys(picked).length) {
  console.log("No letter files found in tools/pack/. Name them a.mp3, b.mp3, ...");
  process.exit(1);
}

fs.mkdirSync(BACKUP, { recursive: true });
const TRIM = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02," +
  "areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse";

for (const ch of Object.keys(picked).sort()) {
  const src = path.join(PACK, picked[ch]);
  const out = path.join(OUT, `${ch}.mp3`);
  const tmp = path.join(OUT, `_${ch}.wav`);
  if (fs.existsSync(out) && !fs.existsSync(path.join(BACKUP, `${ch}.mp3`)))
    fs.copyFileSync(out, path.join(BACKUP, `${ch}.mp3`));

  execFileSync(ffmpegPath, ["-y", "-loglevel", "error", "-i", src, "-af", TRIM, "-ac", "1", "-ar", "24000", tmp]);
  const len = duration(tmp);
  const filters = [];
  if (len > MAX_SEC) filters.push(`atempo=${Math.min(2, len / MAX_SEC).toFixed(2)}`);
  filters.push("loudnorm=I=-16:TP=-1.5", "areverse,afade=t=in:d=0.03,areverse");
  execFileSync(ffmpegPath, ["-y", "-loglevel", "error", "-i", tmp, "-af", filters.join(","),
    "-ar", "24000", "-ac", "1", "-b:a", "96k", out]);
  fs.rmSync(tmp);
  console.log(`${ch}  <- ${picked[ch]}  ${duration(out).toFixed(2)}s`);
}

const missing = [..."abcdefghijklmnopqrstuvwxyz", ...GROUPS].filter(c => !picked[c]);
if (missing.length) console.log(`\nNot in pack (kept old sound): ${missing.join(" ")}`);
if (skipped.length) console.log(`Skipped: ${skipped.join(", ")}`);
console.log("\nDone. Old sounds are in sounds/_backup/. Hard-refresh the app (Ctrl+Shift+R).");
