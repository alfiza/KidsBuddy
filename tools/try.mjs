// node try.mjs "in,sun" [voice] [rate]
// Prints, per word: onset length (quiet consonant before the loud vowel)
// and coda length (quiet consonant after the loud vowel), in seconds.
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import ffmpegPath from "ffmpeg-static";
import { execFileSync } from "child_process";
import fs from "fs";
import { envelope } from "./analyze.mjs";

const voice = process.argv[3] || "en-US-AnaNeural";
const rate = parseFloat(process.argv[4] || "0.9");
const tts = new MsEdgeTTS();
await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
fs.mkdirSync("try", { recursive: true });
for (const text of process.argv[2].split(",")) {
  const { audioStream } = await tts.toStream(text, { rate });
  const chunks = [];
  await new Promise((res, rej) => { audioStream.on("data", d => chunks.push(d)); audioStream.on("close", res); audioStream.on("error", rej); });
  const raw = `try/${text}.mp3`, wav = `try/${text}.wav`;
  fs.writeFileSync(raw, Buffer.concat(chunks));
  execFileSync(ffmpegPath, ["-y", "-loglevel", "error", "-i", raw, "-af",
    "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse", wav]);
  const env = envelope(wav);
  const peak = Math.max(...env.map(f => f.rms));
  let a = 0; while (a < env.length && env[a].rms < peak * 0.6) a++;
  let b = env.length - 1; while (b > 0 && env[b].rms < peak * 0.6) b--;
  const tailNoise = env.slice(b + 1).filter(f => f.zcr > 0.2).length;
  console.log(text.padEnd(8), `onset ${(a / 100).toFixed(2)}s  coda ${((env.length - 1 - b) / 100).toFixed(2)}s (noisy frames ${tailNoise})  total ${(env.length / 100).toFixed(2)}s`);
}
tts.close();
