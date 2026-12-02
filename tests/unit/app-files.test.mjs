// Checks the HTML pages, the offline file list (sw.js) and the manifest.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { read, exists, loadServiceWorkerFiles } from "./load.mjs";

const PAGES = ["index.html", "alphabet.html", "sightwords.html", "three-letter.html", "four-letter.html",
  "big-words.html", "sentences.html", "characters.html"];
const NAV_PAGES = PAGES.filter(p => p !== "index.html");

describe("HTML pages", () => {
  for (const page of PAGES) {
    test(`${page} loads the scripts in the right order`, () => {
      const html = read(page);
      const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
      assert.deepEqual(scripts, ["js/vendor/howler.min.js", "js/data.js", "js/app.js"]);
    });

    test(`${page} links the manifest and stylesheet`, () => {
      const html = read(page);
      assert.match(html, /<link rel="manifest" href="manifest.webmanifest">/);
      assert.match(html, /<link rel="stylesheet" href="css\/style.css">/);
    });
  }

  for (const page of NAV_PAGES) {
    test(`${page} has a menu with every page and marks itself active`, () => {
      const nav = read(page).match(/<nav>(.*?)<\/nav>/s)?.[1];
      assert.ok(nav, "no <nav>");
      const links = [...nav.matchAll(/href="([^"]+)"/g)].map(m => m[1]);
      assert.deepEqual(links, PAGES);
      const active = [...nav.matchAll(/class="active" href="([^"]+)"/g)].map(m => m[1]);
      assert.deepEqual(active, [page]);
    });

    test(`${page} has a content area and a page id`, () => {
      const html = read(page);
      assert.match(html, /<div id="content"><\/div>/);
      assert.match(html, /<body data-page="[a-z]+">/);
    });
  }

  test("home page links to every section", () => {
    const html = read("index.html");
    for (const page of NAV_PAGES) assert.ok(html.includes(`href="${page}"`), page);
  });

  test("every link points to a page that exists", () => {
    for (const page of PAGES) {
      for (const [, href] of read(page).matchAll(/href="([^"#]+\.html)"/g)) assert.ok(exists(href), `${page} -> ${href}`);
    }
  });
});

describe("offline cache (sw.js)", () => {
  const files = loadServiceWorkerFiles();

  test("caches every page", () => {
    for (const page of PAGES) assert.ok(files.includes(page), page);
  });

  test("caches the scripts, styles and manifest", () => {
    for (const f of ["css/style.css", "js/vendor/howler.min.js", "js/data.js", "js/app.js", "manifest.webmanifest"])
      assert.ok(files.includes(f), f);
  });

  test("every cached file exists", () => {
    const missing = files.filter(f => f !== "./" && !exists(decodeURIComponent(f)));
    assert.deepEqual(missing, []);
  });

  test("no file is listed twice", () => {
    const dups = files.filter((f, i) => files.indexOf(f) !== i);
    assert.deepEqual(dups, []);
  });

  test("cache name has a version", () => {
    assert.match(read("sw.js"), /const CACHE = "kidsbuddy-v\d+";/);
  });
});

describe("manifest.webmanifest", () => {
  const m = JSON.parse(read("manifest.webmanifest"));

  test("has the fields needed to install the app", () => {
    assert.ok(m.name && m.short_name, "name");
    assert.equal(m.display, "standalone");
    assert.ok(m.start_url, "start_url");
  });

  test("its icons exist", () => {
    assert.ok(m.icons.length >= 2);
    for (const icon of m.icons) assert.ok(exists(icon.src), icon.src);
  });
});
