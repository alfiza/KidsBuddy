// Prints a voicing profile per 40ms: V = voiced (vowel/nasal), n = noise (hiss), . = quiet
// Usage: node analyze.mjs file1.mp3 file2.mp3 ...
import ffmpegPath from "ffmpeg-static";
import { spawnSync } from "child_process";

export function profile(file) {
  const r = spawnSync(ffmpegPath, ["-loglevel", "error", "-i", file, "-f", "s16le", "-ac", "1", "-ar", "16000", "-"], { maxBuffer: 1 << 26 });
  const b = r.stdout, n = b.length / 2, win = 640;
  let s = "";
  for (let w = 0; w + win <= n; w += win) {
    let e = 0, z = 0, prev = 0;
    for (let i = 0; i < win; i++) {
      const v = b.readInt16LE(2 * (w + i));
      e += v * v;
      if ((v >= 0) !== (prev >= 0)) z++;
      prev = v;
    }
    const rms = Math.sqrt(e / win), zcr = z / win;
    s += rms < 300 ? "." : zcr > 0.25 ? "n" : "V";
  }
  return s;
}

if (process.argv[1].endsWith("analyze.mjs"))
  for (const f of process.argv.slice(2)) console.log(f.padEnd(28), profile(f));

// 10ms frames: [{ rms, zcr }]
export function envelope(file, frameMs = 10) {
  const r = spawnSync(ffmpegPath, ["-loglevel", "error", "-i", file, "-f", "s16le", "-ac", "1", "-ar", "16000", "-"], { maxBuffer: 1 << 26 });
  const b = r.stdout, n = b.length / 2, win = 16 * frameMs, out = [];
  for (let w = 0; w + win <= n; w += win) {
    let e = 0, z = 0, prev = 0;
    for (let i = 0; i < win; i++) {
      const v = b.readInt16LE(2 * (w + i));
      e += v * v;
      if ((v >= 0) !== (prev >= 0)) z++;
      prev = v;
    }
    out.push({ rms: Math.sqrt(e / win), zcr: z / win });
  }
  return out;
}

// Where the vowel starts in a consonant+"uh" clip, in seconds.
// Noisy start (k, t, s, f...): end of the hiss/burst. Voiced start (l, m, b...): loudness jump.
export function vowelOnset(file) {
  const env = envelope(file);
  const peak = Math.max(...env.map(f => f.rms));
  let i = 0;
  while (i < env.length && env[i].rms < peak * 0.05) i++;           // skip silence
  const start = i;
  if (env[i] && env[i].zcr > 0.2) {                                  // noise-led consonant
    while (i < env.length && env[i].zcr > 0.2) i++;
    return { start: start / 100, onset: i / 100, kind: "noise" };
  }
  while (i < env.length && env[i].rms < peak * 0.6) i++;            // voiced: wait for loud vowel
  return { start: start / 100, onset: i / 100, kind: "voiced" };
}
