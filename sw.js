importScripts("js/data.js"); // word lists + ALL_SOUND_KEYS

const CACHE = "kidsbuddy-v24";
const WORDS = [...new Set([...SIGHT_WORDS, ...THREE_LETTER, ...FOUR_LETTER, ...BIG_WORDS]
  .flatMap(g => g.words)
  .concat([...SENTENCES, ...CHARACTERS].flatMap(g => g.items).flatMap(s => sentenceWords(s.text)))
  .map(w => w.toLowerCase()))];
const FILES = [
  "./", "index.html", "alphabet.html", "sightwords.html", "three-letter.html", "four-letter.html", "big-words.html", "sentences.html", "characters.html",
  "css/style.css", "js/vendor/howler.min.js", "js/data.js", "js/app.js", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png",
  ...ALL_SOUND_KEYS.map(k => "sounds/" + k + ".mp3"),
  ...WORDS.map(w => "sounds/words/" + encodeURIComponent(w) + ".mp3")
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network first (so edits show up), fall back to cache when offline.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request, { cache: "reload" }).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request))
  );
});


