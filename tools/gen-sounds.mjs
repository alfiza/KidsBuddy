// Generates phonics letter sounds + whole-word audio with a Microsoft neural voice
// (Edge "Read Aloud" via msedge-tts), trims silence and saves MP3 files for the app.
//
// Usage (from tools/):
//   node gen-sounds.mjs            -> all letters + all words
//   node gen-sounds.mjs letters    -> letters only
//   node gen-sounds.mjs letters ag -> only letters a and g
//   node gen-sounds.mjs words      -> words only
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import ffmpegPath from "ffmpeg-static";
import { execFileSync, spawnSync } from "child_process";
import fs from "fs";
import path from "path";
import vm from "vm";
import { profile, vowelOnset, envelope } from "./analyze.mjs";

const VOICE = "en-US-AnaNeural";          // child-like, clear US voice
const MAX_LETTER_SEC = 0.55;              // kids don't wait: cap each letter sound
const OUT = path.resolve("../sounds");
const WORDS_OUT = path.join(OUT, "words");
const TMP = path.resolve("tmp");
[OUT, WORDS_OUT, TMP].forEach(d => fs.mkdirSync(d, { recursive: true }));

// text = what the voice reads.
// cut  = keep only audio before the first pause (short vowel from a word: "at" -> a of apple).
// tail = keep only the final hiss of a word ("hiss" -> pure s sound, "box" -> ks).
// NOTE: never use repeated letters like "sss"/"nnn": the voice reads them as
// letter names ("ess ess ess"). check() below rejects such clips.
// cons = consonant only, "uh" removed: "stop" (k t p b d g j q) or "hold" (l m n r f v th w y)
const LETTERS = {
  a: { text: "at", cut: true },        b: { text: "buh", cons: "stop" },  c: { text: "kuh", cons: "stop", extra: 0.05 },
  d: { text: "duh", cons: "stop", voice: "en-GB-MaisieNeural" },    e: { text: "egg", cut: true, voice: "en-GB-MaisieNeural" },
  f: { text: "off", coda: true, voice: "en-GB-MaisieNeural" },    g: { text: "guh", cons: "stop", voice: "en-GB-MaisieNeural" }, h: { text: "huh", cons: "stop" },
  i: { text: "it", cut: true },        j: { text: "juh", cons: "stop" },  k: { text: "kuh", cons: "stop", extra: 0.05 },
  l: { text: "la", cons: "hold", rate: 0.5, target: 0.3 },    m: { text: "hmm", head: true },  /* "hmm" minus the h = natural held m */  n: { text: "sun", coda: true, rate: 0.5 },
  o: { text: "ox", cut: true, voice: "en-GB-MaisieNeural" },  // British short o; US "odd" sounds like "ar"
  p: { text: "pa", cons: "stop", rate: 0.5, extra: -0.01 },  /* lip pop + breath puff, no voice (UK phonics p) */  q: { text: "kwuh", cons: "stop" },
  r: { text: "ruh", cons: "hold", rate: 0.5, target: 0.35, voice: "en-GB-MaisieNeural" },    s: { text: "hiss", tail: true },
  t: { text: "tuh", cons: "stop" },    u: { text: "up", cut: true },
  v: { text: "five", coda: true, rate: 0.5 },  /* voiced buzzy v from the end of "five" (UK "love" ends voiceless, sounds like f) */    w: { text: "wuh", cons: "hold" },
  x: { text: "box", tail: true },      y: { text: "yuh", cons: "hold" },  z: { text: "buzz", coda: true, voice: "en-GB-MaisieNeural" },
  // letter groups (see WORD_SOUNDS in js/data.js)
  uh:  { text: "uh" },                th:  { text: "thuh", cons: "hold" },
  sh:  { text: "wish", tail: true },  ee:  { text: "eat", cut: true },
  oa:  { text: "oak", cut: true },    ie:  { text: "eye" },
  ay:  { text: "ape", cut: true },    oo:  { text: "oops", cut: true },
  uu:  { text: "ook", cut: true },    or:  { text: "or" },
  ar:  { text: "art", cut: true },    air: { text: "air" },
  ow:  { text: "out", cut: true },    er:  { text: "irk", cut: true },
  all: { text: "all" },               ing: { text: "king", head: true }, // "ing" alone is spelled I-N-G
  ink: { text: "ink" }
};

// Fails if the clip looks like a repeated letter name (voiced/noise alternating 2+ times).
function check(ch, file) {
  const p = profile(file).replace(/\./g, "");
  const switches = (p.match(/V+n+|n+V+/g) || []).length;
  if (/(V+n+){2,}/.test(p) || switches > 2) throw new Error(`"${ch}" looks repeated: ${p}`);
  return p;
}

let tts, currentVoice = VOICE;
async function connect(voice = currentVoice) {
  currentVoice = voice;
  tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
}
async function useVoice(voice) {
  if (voice === currentVoice) return;
  try { tts.close(); } catch {}
  await connect(voice);
}

async function synth(text, file, rate = 0.9) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const { audioStream } = await tts.toStream(text, { rate });
      const chunks = [];
      await new Promise((res, rej) => {
        audioStream.on("data", d => chunks.push(d));
        audioStream.on("close", res);
        audioStream.on("error", rej);
      });
      const buf = Buffer.concat(chunks);
      if (buf.length < 500) throw new Error("empty audio");
      fs.writeFileSync(file, buf);
      return;
    } catch (e) {
      console.warn(`  retry ${attempt} for "${text}": ${e.message}`);
      try { tts.close(); } catch {}
      await new Promise(r => setTimeout(r, 800 * attempt));
      await connect();
    }
  }
  throw new Error(`failed: ${text}`);
}

function ff(args) { return spawnSync(ffmpegPath, ["-hide_banner", ...args], { encoding: "utf8" }).stderr; }
function duration(file) {
  const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(ff(["-i", file]));
  return m ? +m[1] * 3600 + +m[2] * 60 + parseFloat(m[3]) : 0;
}
const TRIM = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02," +
  "areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04,areverse";

function encode(input, output, filters) {
  execFileSync(ffmpegPath, ["-y", "-loglevel", "error", "-i", input, "-af", filters,
    "-ar", "24000", "-ac", "1", "-b:a", "96k", output]);
}

async function makeLetter(ch) {
  const spec = LETTERS[ch];
  const raw = path.join(TMP, `l_${ch}.mp3`);
  const trimmed = path.join(TMP, `l_${ch}_t.wav`);
  await useVoice(spec.voice || VOICE);
  await synth(spec.text, raw, spec.rate || (spec.cons ? 0.6 : 0.9));
  encode(raw, trimmed, TRIM);

  const filters = [];
  let len = duration(trimmed);
  if (spec.coda) {
    // Keep the quiet consonant at the END of a word, after the loud vowel ("um" -> m, "in" -> n, "off" -> f).
    const env = envelope(trimmed);
    const peak = Math.max(...env.map(f => f.rms));
    let last = env.length - 1;
    while (last > 0 && env[last].rms < peak * 0.6) last--;
    let startFrame = last + 3;                         // 30ms after the vowel ends
    if (spec.fromNoise) {                              // or exactly where the buzz/hiss starts (v, z)
      let i = last + 1;
      while (i < env.length && env[i].zcr <= 0.2) i++;
      if (i < env.length) startFrame = i;
    }
    const t0 = startFrame / 100;
    const segLen = Math.max(0.05, len - t0);
    filters.push(`atrim=start=${t0.toFixed(3)}`, "asetpts=PTS-STARTPTS", "afade=t=in:d=0.03");
    let factor = segLen / 0.28;
    while (factor < 0.5) { filters.push("atempo=0.5"); factor /= 0.5; }
    if (factor < 2) filters.push(`atempo=${factor.toFixed(3)}`);
    filters.push("loudnorm=I=-16:TP=-1.5", "areverse,afade=t=in:d=0.03,areverse");
    const out = path.join(OUT, `${ch}.mp3`);
    encode(trimmed, out, filters.join(","));
    console.log(`${ch}  "${spec.text}" coda  from ${t0.toFixed(2)}s (${segLen.toFixed(2)}s)  -> ${duration(out).toFixed(2)}s`);
    return;
  }
  if (spec.cons) {
    // Consonant only: cut the "uh" off.
    //   stop -> keep burst + a few ms of vowel onset ("k", not "kuh")
    //   hold -> keep the consonant and stretch it to ~0.3s ("lll")
    const o = vowelOnset(trimmed);
    const extra = spec.extra ?? (spec.cons === "stop" ? (o.kind === "noise" ? 0.02 : 0.04) : 0.0);
    const cutAt = Math.max(o.onset + extra, o.start + 0.05);
    len = cutAt;
    filters.push(`atrim=0:${cutAt.toFixed(3)}`);
    if (spec.cons === "hold") {
      const target = spec.target || 0.25, factor0 = cutAt / target; let factor = factor0;  // < 1 means slow down
      while (factor < 0.5) { filters.push("atempo=0.5"); factor /= 0.5; }
      filters.push(`atempo=${factor.toFixed(3)}`);
      len = target + o.start;
    }
    filters.push("loudnorm=I=-16:TP=-1.5", "areverse,afade=t=in:d=0.025,areverse");
    const out = path.join(OUT, `${ch}.mp3`);
    encode(trimmed, out, filters.join(","));
    console.log(`${ch}  "${spec.text}" ${spec.cons}  onset ${o.onset.toFixed(2)}s (${o.kind})  -> ${duration(out).toFixed(2)}s`);
    return;
  }
  if (spec.cut) {
    // keep the vowel only: everything before the first pause
    const log = ff(["-i", trimmed, "-af", "silencedetect=noise=-35dB:d=0.03", "-f", "null", "-"]);
    const m = /silence_start: ([\d.]+)/.exec(log);
    if (m) { len = parseFloat(m[1]); filters.push(`atrim=0:${len.toFixed(3)}`); }
    filters.push("atempo=0.8"); len /= 0.8;
  } else if (spec.head) {
    // drop the leading hiss/burst ("king" -> "ing")
    const p = profile(trimmed);
    let start = 0;
    while (start < p.length && p[start] !== "V") start++;
    const t0 = start * 0.04;
    len -= t0;
    filters.push(`atrim=start=${t0.toFixed(3)}`, "asetpts=PTS-STARTPTS", "afade=t=in:d=0.015");
  } else if (spec.tail) {
    // keep the final hiss run (40ms windows from profile())
    const p = profile(trimmed);
    let end = p.length - 1;
    while (end > 0 && p[end] === ".") end--;
    let start = end;
    while (start > 0 && p[start - 1] === "n") start--;
    const t0 = start * 0.04;
    len = len - t0;
    filters.push(`atrim=start=${t0.toFixed(3)}`, "asetpts=PTS-STARTPTS", "afade=t=in:d=0.02");
    if (len < 0.35) { filters.push(`atempo=${Math.max(0.5, len / 0.35).toFixed(2)}`); len = 0.35; }
  }
  if (len > MAX_LETTER_SEC) filters.push(`atempo=${Math.min(2, len / MAX_LETTER_SEC).toFixed(2)}`);
  filters.push("loudnorm=I=-16:TP=-1.5", "areverse,afade=t=in:d=0.03,areverse");
  const out = path.join(OUT, `${ch}.mp3`);
  encode(trimmed, out, filters.join(","));
  const p = check(ch, out);
  console.log(`${ch}  "${spec.text}"  ${duration(out).toFixed(2)}s  ${p}`);
}

function loadWords() {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync("../js/data.js", "utf8") +
    "\nthis.ALL = [...SIGHT_WORDS, ...THREE_LETTER, ...FOUR_LETTER, ...BIG_WORDS].flatMap(g => g.words)" +
    ".concat([...SENTENCES, ...CHARACTERS].flatMap(g => g.items).flatMap(s => sentenceWords(s.text)));", ctx);
  return [...new Set(ctx.ALL.map(w => w.toLowerCase()))];
}

async function makeWord(word) {
  await useVoice(VOICE);
  const raw = path.join(TMP, `w_${word}.mp3`);
  // "I" alone gets read as a roman numeral sometimes; full stop keeps it a word.
  await synth(word === "i" ? "I." : word, raw, 0.95);
  const out = path.join(WORDS_OUT, `${word}.mp3`);
  encode(raw, out, TRIM + ",loudnorm=I=-16:TP=-1.5");
  return duration(out);
}

const mode = process.argv[2] || "all";
await connect();
if (mode === "all" || mode === "letters") {
  // node gen-sounds.mjs letters "a,th,ee"  -> only those sounds
  const only = process.argv[3] ? process.argv[3].split(",") : Object.keys(LETTERS);
  for (const ch of only) {
    if (!LETTERS[ch]) { console.warn(`unknown sound "${ch}"`); continue; }
    try { await makeLetter(ch); } catch (e) { console.error(`FAILED ${ch}: ${e.message}`); }
  }
}
if (mode === "all" || mode === "words") {
  const words = loadWords();
  let n = 0;
  for (const w of words) {
    if (process.argv[3] !== "all" && fs.existsSync(path.join(WORDS_OUT, `${w}.mp3`))) { n++; continue; } // skip existing
    const d = await makeWord(w);
    if (d < 0.15 || d > 1.6) console.warn(`  check word "${w}": ${d.toFixed(2)}s`);
    if (++n % 25 === 0) console.log(`words ${n}/${words.length}`);
  }
  console.log(`words done: ${words.length}`);
}
tts.close();
fs.rmSync(TMP, { recursive: true, force: true });
