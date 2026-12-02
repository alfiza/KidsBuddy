// Helpers to load the app's browser scripts (js/data.js, sw.js) inside Node.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const read = rel => fs.readFileSync(path.join(ROOT, rel), "utf8");
export const exists = rel => fs.existsSync(path.join(ROOT, rel));

// Runs js/data.js and returns its word lists and helpers.
export function loadData() {
  const ctx = vm.createContext({});
  vm.runInContext(read("js/data.js") + `
    this.D = { LETTER_SOUNDS, SIGHT_WORDS, THREE_LETTER, FOUR_LETTER, BIG_WORDS,
               SENTENCES, CHARACTERS, WORD_SOUNDS, soundsOf, ALL_SOUND_KEYS, sentenceWords };`, ctx);
  // Objects made inside the sandbox have their own Array/Object types, which strict
  // comparisons treat as different. Copy everything into normal Node values.
  const plain = v => JSON.parse(JSON.stringify(v));
  const d = ctx.D;
  return {
    LETTER_SOUNDS: plain(d.LETTER_SOUNDS), SIGHT_WORDS: plain(d.SIGHT_WORDS), THREE_LETTER: plain(d.THREE_LETTER),
    FOUR_LETTER: plain(d.FOUR_LETTER), BIG_WORDS: plain(d.BIG_WORDS), SENTENCES: plain(d.SENTENCES),
    CHARACTERS: plain(d.CHARACTERS), WORD_SOUNDS: plain(d.WORD_SOUNDS), ALL_SOUND_KEYS: plain(d.ALL_SOUND_KEYS),
    soundsOf: word => plain(d.soundsOf(word)),
    sentenceWords: text => plain(d.sentenceWords(text))
  };
}

// Runs sw.js with a fake service-worker environment and returns its FILES list.
export function loadServiceWorkerFiles() {
  const ctx = vm.createContext({ self: { addEventListener() {} } });
  ctx.importScripts = file => vm.runInContext(read(file), ctx);
  vm.runInContext(read("sw.js") + "\nthis.FILES_OUT = FILES;", ctx);
  return [...ctx.FILES_OUT];
}
