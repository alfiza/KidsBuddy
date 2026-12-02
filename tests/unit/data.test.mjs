// Checks the word lists, sound splits and sentences in js/data.js.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { loadData, exists } from "./load.mjs";

const D = loadData();
const WORD_LISTS = { SIGHT_WORDS: D.SIGHT_WORDS, THREE_LETTER: D.THREE_LETTER, FOUR_LETTER: D.FOUR_LETTER, BIG_WORDS: D.BIG_WORDS };
const allWords = Object.values(WORD_LISTS).flatMap(groups => groups.flatMap(g => g.words));
const allSentences = [...D.SENTENCES, ...D.CHARACTERS].flatMap(g => g.items);

describe("word lists", () => {
  test("every group has a title and at least one word", () => {
    for (const [name, groups] of Object.entries(WORD_LISTS)) {
      for (const g of groups) {
        assert.ok(g.title, `${name}: a group has no title`);
        assert.ok(g.words.length > 0, `${name} / ${g.title}: no words`);
      }
    }
  });

  test("no duplicate words inside a group", () => {
    for (const groups of Object.values(WORD_LISTS)) {
      for (const g of groups) {
        const lower = g.words.map(w => w.toLowerCase());
        const dups = lower.filter((w, i) => lower.indexOf(w) !== i);
        assert.deepEqual(dups, [], `${g.title}: duplicate words`);
      }
    }
  });

  test("3 letter page has only 3 letter words", () => {
    const bad = D.THREE_LETTER.flatMap(g => g.words).filter(w => w.length !== 3);
    assert.deepEqual(bad, []);
  });

  test("4 letter page has only 4 letter words", () => {
    const bad = D.FOUR_LETTER.flatMap(g => g.words).filter(w => w.length !== 4);
    assert.deepEqual(bad, []);
  });

  test("big words page has only 6 or 7 letter words", () => {
    const bad = D.BIG_WORDS.flatMap(g => g.words).filter(w => w.length < 6 || w.length > 7);
    assert.deepEqual(bad, []);
  });

  test("words contain only letters", () => {
    const bad = allWords.filter(w => !/^[A-Za-z]+$/.test(w));
    assert.deepEqual(bad, []);
  });
});

describe("sound splits (soundsOf)", () => {
  test("a regular word is split into one tile per letter", () => {
    assert.deepEqual(D.soundsOf("cat"), [
      { text: "c", sound: "c" }, { text: "a", sound: "a" }, { text: "t", sound: "t" }
    ]);
  });

  test("letter groups become one tile", () => {
    assert.deepEqual(D.soundsOf("the").map(t => t.text), ["th", "e"]);
    assert.deepEqual(D.soundsOf("ball").map(t => t.text), ["b", "all"]);
    assert.deepEqual(D.soundsOf("ring").map(t => t.text), ["r", "ing"]);
  });

  test("a tile can play a different sound than its letters", () => {
    const these = D.soundsOf("these");
    assert.equal(these[2].text, "s");
    assert.equal(these[2].sound, "z");
  });

  test("silent letters have an empty sound", () => {
    const last = D.soundsOf("like").at(-1);
    assert.deepEqual(last, { text: "e", sound: "" });
  });

  test("tiles always spell the word exactly", () => {
    const bad = allWords.filter(w => D.soundsOf(w).map(t => t.text).join("").toLowerCase() !== w.toLowerCase());
    assert.deepEqual(bad, []);
  });

  test("every hand-written split belongs to a word that is on a page", () => {
    const onPage = new Set(allWords.map(w => w.toLowerCase()));
    const unused = Object.keys(D.WORD_SOUNDS).filter(k => !onPage.has(k));
    assert.deepEqual(unused, []);
  });

  test("every word has at least one tile with a sound", () => {
    const bad = allWords.filter(w => !D.soundsOf(w).some(t => t.sound));
    assert.deepEqual(bad, []);
  });
});

describe("sound files", () => {
  test("all 26 letters are in ALL_SOUND_KEYS", () => {
    for (const ch of "abcdefghijklmnopqrstuvwxyz") assert.ok(D.ALL_SOUND_KEYS.includes(ch), ch);
  });

  test("every sound key has an mp3 in sounds/", () => {
    const missing = D.ALL_SOUND_KEYS.filter(k => !exists(`sounds/${k}.mp3`));
    assert.deepEqual(missing, []);
  });

  test("every word on a page has a backup recording in sounds/words/", () => {
    const words = [...new Set(allWords.map(w => w.toLowerCase()))];
    const missing = words.filter(w => !exists(`sounds/words/${w}.mp3`));
    assert.deepEqual(missing, []);
  });

  test("every word in a sentence has a backup recording", () => {
    const words = [...new Set(allSentences.flatMap(s => D.sentenceWords(s.text)).map(w => w.toLowerCase()))];
    const missing = words.filter(w => !exists(`sounds/words/${w}.mp3`));
    assert.deepEqual(missing, []);
  });

  test("every letter has a fallback sound text", () => {
    for (const ch of "abcdefghijklmnopqrstuvwxyz") assert.ok(D.LETTER_SOUNDS[ch], ch);
  });
});

describe("sentences", () => {
  test("sentenceWords removes punctuation but keeps ' and -", () => {
    assert.deepEqual(D.sentenceWords("The cat is on the mat."), ["The", "cat", "is", "on", "the", "mat"]);
    assert.deepEqual(D.sentenceWords("Spider-Man is Simba's friend!"), ["Spider-Man", "is", "Simba's", "friend"]);
  });

  test("every section has a title and sentences", () => {
    for (const g of [...D.SENTENCES, ...D.CHARACTERS]) {
      assert.ok(g.title, "section without title");
      assert.ok(g.items.length > 0, `${g.title}: no sentences`);
    }
  });

  test("every sentence has a picture and ends with . ! or ?", () => {
    for (const s of allSentences) {
      assert.ok(s.pic, `no picture: ${s.text}`);
      assert.match(s.text, /[.!?]$/, `no end mark: ${s.text}`);
    }
  });

  test("sentences start with a capital letter", () => {
    const bad = allSentences.filter(s => !/^[A-Z0-9]/.test(s.text)).map(s => s.text);
    assert.deepEqual(bad, []);
  });

  test("sentences are short (max 10 words)", () => {
    const long = allSentences.filter(s => D.sentenceWords(s.text).length > 10).map(s => s.text);
    assert.deepEqual(long, []);
  });

  test("no duplicate sentences", () => {
    const texts = allSentences.map(s => s.text);
    const dups = texts.filter((t, i) => texts.indexOf(t) !== i);
    assert.deepEqual(dups, []);
  });
});
