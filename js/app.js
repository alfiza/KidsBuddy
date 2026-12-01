// ---------- Settings ----------
const SOUND_GAP_MS = 120;      // pause between sounds ("sh" .. "i" .. "p")
const BEFORE_WORD_MS = 250;    // pause before the whole word
const WORD_RATE = 0.85;        // device voice speed for the whole word

let playToken = 0;             // bumps on every new tap, cancels older sequences

// ---------- Sound clips (Howler.js) ----------
// One Howl per sound key (a-z plus groups like th, sh, ee). Preloaded, Web Audio, instant.
const clips = {};
ALL_SOUND_KEYS.forEach(key => {
  clips[key] = new Howl({ src: ["sounds/" + key + ".mp3"], preload: true });
});
let currentClip = null;

function playClip(key) {
  return new Promise(resolve => {
    const clip = clips[key];
    if (!clip || clip.state() === "unloaded") return resolve();
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    const id = clip.play();
    currentClip = { clip, id, finish };
    clip.once("end", finish, id);
    clip.once("stop", finish, id);
    clip.once("playerror", finish, id);
    // safety net if an event never fires
    setTimeout(finish, Math.max(1500, (clip.duration() || 1) * 1000 + 500));
  });
}

// ---------- Whole word: device text-to-speech ----------
const HAS_TTS = typeof speechSynthesis !== "undefined";
let voice = null;
function pickVoice() {
  if (!HAS_TTS) return null;
  const v = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang));
  return v.find(x => /en[-_]US/i.test(x.lang) && /natural|neural|google|samantha|zira|aria|jenny/i.test(x.name))
    || v.find(x => /en[-_](US|GB)/i.test(x.lang)) || v[0] || null;
}
if (HAS_TTS) {
  voice = pickVoice();
  speechSynthesis.onvoiceschanged = () => { voice = pickVoice(); };
}

// Recorded word file, used when the device has no English voice.
function playWordFile(word) {
  return new Promise(resolve => {
    const h = new Howl({
      src: ["sounds/words/" + encodeURIComponent(word.toLowerCase()) + ".mp3"],
      onend: resolve, onloaderror: resolve, onplayerror: resolve, onstop: resolve
    });
    currentClip = { clip: h, id: h.play(), finish: resolve };
  });
}

function sayWord(word) {
  if (!HAS_TTS || !voice) return playWordFile(word);
  return new Promise(resolve => {
    const u = new SpeechSynthesisUtterance(word === "I" ? "I" : word.toLowerCase());
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = WORD_RATE;
    u.pitch = 1.1;
    let started = false;
    u.onstart = () => { started = true; };
    u.onend = resolve;
    u.onerror = () => (started ? resolve() : playWordFile(word).then(resolve));
    speechSynthesis.speak(u);
  });
}

// ---------- Playback ----------
const pause = ms => new Promise(r => setTimeout(r, ms));

function stopAll() {
  playToken++;
  if (HAS_TTS) speechSynthesis.cancel();
  if (currentClip) { currentClip.clip.stop(currentClip.id); currentClip.finish(); currentClip = null; }
  document.querySelectorAll(".lit").forEach(el => el.classList.remove("lit"));
  document.querySelectorAll(".saying").forEach(el => el.classList.remove("saying"));
}

// Tap one tile: its sound only.
async function playTile(tile, el) {
  stopAll();
  if (!tile.sound) { el.classList.add("wiggle"); setTimeout(() => el.classList.remove("wiggle"), 400); return; }
  const token = playToken;
  el.classList.add("lit");
  await playClip(tile.sound);
  if (token === playToken) el.classList.remove("lit");
}

// Play button: each sound in turn ("sh" -> "i" -> "p"), then the whole word.
async function playWord(word, tiles, tileEls, card) {
  stopAll();
  const token = playToken;
  for (let i = 0; i < tiles.length; i++) {
    if (token !== playToken) return;
    if (!tiles[i].sound) continue;          // silent letters stay quiet
    tileEls[i].classList.add("lit");
    await playClip(tiles[i].sound);
    tileEls[i].classList.remove("lit");
    if (token !== playToken) return;
    await pause(SOUND_GAP_MS);
  }
  await pause(BEFORE_WORD_MS - SOUND_GAP_MS);
  if (token !== playToken) return;
  card.classList.add("saying");
  await sayWord(word);
  if (token === playToken) card.classList.remove("saying");
}

// ---------- My own recorded sounds (stored on this device, IndexedDB) ----------
const myDB = new Promise(resolve => {
  if (!("indexedDB" in window)) return resolve(null);
  const r = indexedDB.open("kidsbuddy", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("sounds");
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => resolve(null);
});
function dbCall(mode, fn) {
  return myDB.then(db => db && new Promise((res, rej) => {
    const req = fn(db.transaction("sounds", mode).objectStore("sounds"));
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  }));
}
const myKeys = new Set();
const defaultClips = { ...clips };

function useMySound(key, blob) {
  const url = URL.createObjectURL(blob);
  clips[key] = new Howl({ src: [url], format: ["wav"], preload: true });
  myKeys.add(key);
}
function useDefaultSound(key) {
  clips[key] = defaultClips[key];
  myKeys.delete(key);
}
// Load saved recordings at start-up; they replace the built-in sounds everywhere.
const myReady = (async () => {
  try {
    const keys = (await dbCall("readonly", s => s.getAllKeys())) || [];
    for (const k of keys) useMySound(k, await dbCall("readonly", s => s.get(k)));
  } catch (e) { /* no saved sounds */ }
})();

// Trim silence, normalise volume, save as 16-bit mono WAV.
async function cleanRecording(blob) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
  ctx.close();
  const data = buf.getChannelData(0), rate = buf.sampleRate;
  let peak = 0;
  for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
  if (peak < 0.01) throw new Error("too quiet");
  const thr = peak * 0.08;
  let a = 0, b = data.length - 1;
  while (a < b && Math.abs(data[a]) < thr) a++;
  while (b > a && Math.abs(data[b]) < thr) b--;
  a = Math.max(0, a - Math.round(rate * 0.02));
  b = Math.min(data.length - 1, b + Math.round(rate * 0.06));
  const n = b - a + 1, gain = 0.9 / peak, fade = Math.round(rate * 0.02);
  const out = new DataView(new ArrayBuffer(44 + n * 2));
  const str = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF"); out.setUint32(4, 36 + n * 2, true); str(8, "WAVE"); str(12, "fmt ");
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true);
  out.setUint16(34, 16, true); str(36, "data"); out.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    let v = data[a + i] * gain;
    if (i > n - fade) v *= (n - i) / fade;   // soft end, no click
    out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 0x7fff, true);
  }
  return new Blob([out.buffer], { type: "audio/wav" });
}

let micStream = null;
async function recordSound(btn, maxMs = 3000) {
  if (!micStream) micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true } });
  return new Promise((resolve, reject) => {
    const rec = new MediaRecorder(micStream);
    const chunks = [];
    rec.ondataavailable = e => chunks.push(e.data);
    rec.onstop = () => resolve(new Blob(chunks, { type: rec.mimeType }));
    rec.onerror = e => reject(e.error);
    const stop = () => { if (rec.state === "recording") rec.stop(); };
    btn.onclick = stop;                       // tap again to stop
    setTimeout(stop, maxMs);                  // or stop by itself
    rec.start();
  });
}

const GROUP_KEYS = ALL_SOUND_KEYS.filter(k => k.length > 1);
const GROUP_HINTS = {
  th: "this", sh: "ship", ee: "see", oa: "go", ie: "my", ay: "day", oo: "moon", uu: "book",
  or: "for", ar: "star", air: "chair", ow: "cow", er: "bird", uh: "the", all: "ball", ing: "ring", ink: "pink"
};

function renderRecorder(container) {
  const panel = document.createElement("div");
  panel.className = "rec-panel";
  panel.innerHTML = '<p class="rec-help">Tap 🎤, say the sound once, then tap ⏹ (or wait 3 seconds). ' +
    'Your sound is used everywhere in the app. ↺ goes back to the built-in sound.</p>';
  const list = document.createElement("div");
  list.className = "rec-list";

  const row = (key, label, hint) => {
    const r = document.createElement("div");
    r.className = "rec-row";
    r.innerHTML = `<span class="rec-key"></span><span class="rec-hint"></span>
      <span class="rec-state"></span>
      <button class="rec-play" aria-label="Play">▶</button>
      <button class="rec-mic" aria-label="Record">🎤</button>
      <button class="rec-reset" aria-label="Use built-in sound">↺</button>`;
    r.querySelector(".rec-key").textContent = label;
    r.querySelector(".rec-hint").textContent = hint || "";
    const state = r.querySelector(".rec-state");
    const reset = r.querySelector(".rec-reset");
    const mic = r.querySelector(".rec-mic");
    const refresh = () => {
      const mine = myKeys.has(key);
      state.textContent = mine ? "✓ my voice" : "built-in";
      r.classList.toggle("mine", mine);
      reset.disabled = !mine;
    };
    r.querySelector(".rec-play").onclick = () => { stopAll(); playClip(key); };
    async function startRecording() {
      stopAll();
      mic.textContent = "⏹";
      mic.classList.add("recording");
      try {
        const raw = await recordSound(mic);          // mic.onclick now stops recording
        const clean = await cleanRecording(raw);
        await dbCall("readwrite", s => s.put(clean, key));
        useMySound(key, clean);
        refresh();
        setTimeout(() => playClip(key), 150);         // play it back
      } catch (e) {
        alert(e && e.message === "too quiet" ? "I couldn't hear anything. Try again a bit louder."
          : "The microphone is not available. Allow microphone access and try again.");
      } finally {
        mic.textContent = "🎤";
        mic.classList.remove("recording");
        mic.onclick = startRecording;
      }
    }
    mic.onclick = startRecording;
    reset.onclick = async () => {
      await dbCall("readwrite", s => s.delete(key));
      useDefaultSound(key);
      refresh();
      playClip(key);
    };
    refresh();
    myReady.then(refresh);
    return r;
  };

  const h1 = document.createElement("h3"); h1.textContent = "Letters";
  list.appendChild(h1);
  "abcdefghijklmnopqrstuvwxyz".split("").forEach(ch => list.appendChild(row(ch, ch.toUpperCase() + ch)));
  const h2 = document.createElement("h3"); h2.textContent = "Letter groups";
  list.appendChild(h2);
  GROUP_KEYS.forEach(k => list.appendChild(row(k, k, GROUP_HINTS[k] ? "as in " + GROUP_HINTS[k] : "")));

  panel.appendChild(list);
  container.appendChild(panel);
  return panel;
}

// ---------- A to Z page ----------
function renderAlphabet(container) {
  const grid = document.createElement("div");
  grid.className = "abc-grid";
  "abcdefghijklmnopqrstuvwxyz".split("").forEach((ch, i) => {
    const b = document.createElement("button");
    b.className = "abc-tile c" + (i % 6);
    b.innerHTML = '<span class="abc-big"></span><span class="abc-small"></span>';
    b.querySelector(".abc-big").textContent = ch.toUpperCase();
    b.querySelector(".abc-small").textContent = ch;
    b.setAttribute("aria-label", "Sound of " + ch);
    b.addEventListener("click", () => playTile({ text: ch, sound: ch }, b));
    grid.appendChild(b);
  });

  const toggle = document.createElement("button");
  toggle.className = "rec-toggle";
  toggle.textContent = "🎤 Record my own sounds";
  container.appendChild(toggle);
  container.appendChild(grid);
  const panel = renderRecorder(container);
  panel.hidden = true;
  toggle.onclick = () => {
    stopAll();
    const recording = panel.hidden;
    panel.hidden = !recording;
    grid.hidden = recording;
    toggle.textContent = recording ? "✓ Done, back to letters" : "🎤 Record my own sounds";
    window.scrollTo({ top: 0 });
  };
  if (location.hash === "#record") toggle.click();   // alphabet.html#record opens the recorder
}

// ---------- Rendering ----------
// Collapsible section with a colored header. Returns the grid to fill.
function makeSection(container, title, countLabel, gi) {
  const page = document.body.dataset.page;
  const section = document.createElement("section");
  section.className = "group";
  const key = "kb-open-" + page + "-" + gi;
  const saved = localStorage.getItem(key);
  const isOpen = saved === null ? gi === 0 : saved === "1";
  if (isOpen) section.classList.add("open");

  const h = document.createElement("button");
  h.className = "group-toggle";
  h.setAttribute("aria-expanded", String(isOpen));
  h.innerHTML = '<span class="g-title"></span><span class="g-count"></span><span class="g-arrow">▼</span>';
  h.querySelector(".g-title").textContent = title;
  h.querySelector(".g-count").textContent = countLabel;
  h.addEventListener("click", () => {
    stopAll();
    const open = section.classList.toggle("open");
    h.setAttribute("aria-expanded", String(open));
    localStorage.setItem(key, open ? "1" : "0");
    if (open) setTimeout(() => section.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  });
  section.appendChild(h);

  const grid = document.createElement("div");
  grid.className = "grid";
  section.appendChild(grid);
  container.appendChild(section);
  return grid;
}

function renderGroups(container, groups) {
  groups.forEach((group, gi) => {
    const grid = makeSection(container, group.title, group.words.length + " words", gi);
    group.words.forEach(word => {
      const tiles = soundsOf(word);
      const card = document.createElement("div");
      card.className = "card";

      const lettersBox = document.createElement("div");
      lettersBox.className = "letters";
      const tileEls = tiles.map(tile => {
        const b = document.createElement("button");
        b.className = "letter" + (tile.text.length > 1 ? " group-tile" : "") + (tile.sound ? "" : " silent");
        b.style.flexGrow = tile.text.length;
        b.textContent = tile.text;
        b.setAttribute("aria-label", tile.sound ? "Sound of " + tile.text : tile.text + " is silent");
        b.addEventListener("click", () => playTile(tile, b));
        lettersBox.appendChild(b);
        return b;
      });

      const play = document.createElement("button");
      play.className = "play";
      play.textContent = "▶";
      play.setAttribute("aria-label", "Play " + word);
      play.addEventListener("click", () => playWord(word, tiles, tileEls, card));

      const w = document.createElement("button");
      w.className = "wordtext";
      w.textContent = word;
      w.addEventListener("click", () => { stopAll(); sayWord(word); });

      // Word first (big), then its sounds, then play.
      const sounds = document.createElement("div");
      sounds.className = "sounds";
      sounds.append(lettersBox, play);
      card.append(w, sounds);
      grid.appendChild(card);
    });
  });
}

// ---------- Sentences ----------
function saySentence(text) {
  if (!HAS_TTS || !voice) return Promise.resolve();   // words were already read one by one
  return new Promise(resolve => {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice; u.lang = voice.lang; u.rate = 0.85; u.pitch = 1.1;
    u.onend = resolve; u.onerror = resolve;
    speechSynthesis.speak(u);
  });
}

// Read word by word (highlighted), then the whole sentence.
async function playSentence(item, wordEls, card) {
  stopAll();
  const token = playToken;
  const words = sentenceWords(item.text);
  for (let i = 0; i < wordEls.length; i++) {
    if (token !== playToken) return;
    wordEls[i].classList.add("lit");
    await sayWord(words[i]);
    wordEls[i].classList.remove("lit");
    if (token !== playToken) return;
    await pause(150);
  }
  await pause(250);
  if (token !== playToken) return;
  card.classList.add("saying");
  await saySentence(item.text);
  if (token === playToken) card.classList.remove("saying");
}

function renderSentences(container, groups) {
  groups.forEach((group, gi) => {
    const grid = makeSection(container, group.title, group.items.length + " sentences", gi);
    grid.classList.add("sentence-grid");
    group.items.forEach(item => {
      const card = document.createElement("div");
      card.className = "card sentence-card";

      const pic = document.createElement("div");
      pic.className = "pic";
      pic.textContent = item.pic;
      pic.setAttribute("aria-hidden", "true");

      const line = document.createElement("div");
      line.className = "sentence";
      const wordEls = item.text.split(/\s+/).map(token => {
        const b = document.createElement("button");
        b.className = "sword";
        b.textContent = token;
        const clean = token.replace(/[^A-Za-z'-]/g, "");
        b.addEventListener("click", () => { stopAll(); b.classList.add("lit"); sayWord(clean).then(() => b.classList.remove("lit")); });
        line.appendChild(b);
        return b;
      });

      const play = document.createElement("button");
      play.className = "play";
      play.textContent = "▶";
      play.setAttribute("aria-label", "Read: " + item.text);
      play.addEventListener("click", () => playSentence(item, wordEls, card));

      card.append(pic, line, play);
      grid.appendChild(card);
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const page = document.body.dataset.page;
  const main = document.getElementById("content");
  if (!main) return;
  if (page === "abc") { renderAlphabet(main); return; }

  const bar = document.createElement("div");
  bar.className = "toggle-all";
  bar.innerHTML = '<button data-open="1">Open all</button><button data-open="0">Close all</button>';
  bar.addEventListener("click", e => {
    const btn = e.target.closest("button"); if (!btn) return;
    const open = btn.dataset.open === "1";
    main.querySelectorAll(".group").forEach((sec, gi) => {
      sec.classList.toggle("open", open);
      sec.querySelector(".group-toggle").setAttribute("aria-expanded", String(open));
      localStorage.setItem("kb-open-" + page + "-" + gi, open ? "1" : "0");
    });
  });
  main.before(bar);

  if (page === "sight") renderGroups(main, SIGHT_WORDS);
  if (page === "three") renderGroups(main, THREE_LETTER);
  if (page === "four") renderGroups(main, FOUR_LETTER);
  if (page === "big") renderGroups(main, BIG_WORDS);
  if (page === "sent") renderSentences(main, SENTENCES);
  if (page === "chars") renderSentences(main, CHARACTERS);
});

// ---------- App behaviour ----------
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
// Stop sound when the app is hidden.
document.addEventListener("visibilitychange", () => { if (document.hidden) stopAll(); });
// No long-press menu.
document.addEventListener("contextmenu", e => e.preventDefault());
