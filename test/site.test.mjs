// What the built page must keep, read off dist/ after `npm run build`.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const DIST = path.join(import.meta.dirname, "..", "dist");
const html = fs.readFileSync(path.join(DIST, "index.html"), "utf8");

test("the framework, preview and four groups keep the Home switcher", () => {
  assert.match(html, /<h1 class="welcome">Build UI5 apps<br\s*\/?\s*>purely in <span>ABAP<\/span><\/h1>/);
  assert.match(html, /<p class="tagline">abap2UI5 is an open-source framework/);
  assert.match(html, /<form id="greeting" hidden>/);
  assert.match(html, /<noscript>Example result for Mia/);
  assert.match(html, /<div class="facts">[\s\S]*sample apps[\s\S]*contributors[\s\S]*ABAP Cloud/);
  const groups = [...html.matchAll(/<section class="group" id="([^"]+)">([\s\S]*?)<\/section>/g)];
  assert.deepEqual(groups.map(group => group[1]), ["introduction", "try-it", "more", "community"]);
  assert.deepEqual(groups.slice(0, 3).map(group =>
    [...group[2].matchAll(/<strong>([^<]+)<\/strong>/g)].map(tile => tile[1])
  ), [
    ["For developers", "For managers", "For architects"],
    ["Samples", "Playground", "Layout Editor"],
    ["Addons &amp; Tools", "AI App Builder", "AI Agent"],
  ]);
  const menu = html.match(/<nav id="family-roles"[^>]*popover="auto"[^>]*>([\s\S]*?)<\/nav>/);
  assert.ok(menu);
  assert.match(html, /popovertarget="family-roles">\s*Home/);
  assert.match(menu[1], /href="\/" aria-current="page"/);
  const links = [...menu[1].matchAll(/<a href="([^"]+)"/g)].map(m => m[1]);
  const cards = [...html.matchAll(/<a class="tile inside" href="([^"]+)">/g)].map(m => m[1]);
  assert.equal(cards.length, 5);
  assert.deepEqual(links.slice(0, 6), ["/", ...cards]);
  assert.equal(links.length, 10);
  assert.deepEqual([...menu[1].matchAll(/href="([^"]+)" target="_blank" rel="noopener"/g)].map(m => m[1]), links.slice(6));
  assert.doesNotMatch(html, /href="https:\/\/abap2ui5\.github\.io\/docs\/[^"]*" target="_blank"/);
});

test("only the local preview script runs on Home under the same-origin policy", () => {
  assert.deepEqual(html.match(/<script\b[\s\S]*?<\/script>/gi), [
    '<script type="module" src="/preview.js"></script>',
  ]);
  assert.doesNotMatch(html, /id="search"|id="search-input"/, "a search box on the home page");
  assert.match(html, />Install with abapGit<\/a>/, "the second call");
  assert.doesNotMatch(html, /\son[a-z]+=/i, "an inline event handler");
  assert.doesNotMatch(html, /\sstyle="/i, "an inline style the policy would refuse");
  const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/);
  assert.ok(csp, "a Content-Security-Policy meta");
  assert.match(csp[1], /script-src 'self'(;|$)/);
  assert.match(csp[1], /connect-src 'self'(;|$)/);
  assert.match(csp[1], /default-src 'self'/);
  // the About page runs none
  assert.doesNotMatch(fs.readFileSync(path.join(DIST, "about", "index.html"), "utf8"), /<script\b/i, "a script on the About page");
});

test("the search box: hidden until its script shows it, reading the docs' index with the docs' matcher", () => {
  const page = fs.readFileSync(path.join(DIST, "search", "index.html"), "utf8");
  assert.match(page, /<div class="search" id="search" role="search" data-mode="page" hidden>/, "no box without the script");
  assert.match(page, /<input id="search-input" type="search"[^>]*aria-controls="search-results"/);
  assert.match(page, /<div class="search-panel" id="search-panel" hidden>/, "the panel under the field, closed");
  const box = fs.readFileSync(path.join(DIST, "search.js"), "utf8");
  assert.match(box, /from '\.\/search-engine\.js'/, "the matcher beside it");
  assert.match(box, /'\/docs\/search-index\.json'/, "the index of the docs, on this origin");
  assert.doesNotMatch(box, /localStorage|sessionStorage|document\.cookie/, "nothing stored");
  assert.doesNotMatch(box, /innerHTML|insertAdjacentHTML|outerHTML/, "no title of the index read as markup");
  // the copy of abap2UI5/docs scripts/lib/search-engine.js exports what the box imports
  const engine = fs.readFileSync(path.join(DIST, "search-engine.js"), "utf8");
  for (const name of ["search", "grouped", "highlight", "loadIndex", "jumps", "elsewhere", "actions", "parseScope"]) {
    assert.match(engine, new RegExp(`export (async )?function ${name}\\(`), `search-engine.js exports ${name}`);
  }
});

test("the listbox holds only the hits; notes are a polite status and the way out sits beside it", () => {
  const page = fs.readFileSync(path.join(DIST, "search", "index.html"), "utf8");
  const panel = page.match(/<div class="search-panel" id="search-panel" hidden>([\s\S]*?)<\/div>\s*<\/div>/);
  assert.ok(panel, "the panel");
  const parts = [...panel[1].matchAll(/<div class="([^"]+)" id="([^"]+)"([^>]*)>/g)].map((m) => [m[2], m[3]]);
  assert.deepEqual(parts.map(([id]) => id), ["search-status", "search-results", "search-out"], "status, listbox, way out - siblings");
  assert.match(parts[0][1], /role="status"/);
  assert.match(parts[0][1], /aria-live="polite"/);
  assert.match(parts[1][1], /role="listbox"/);
  assert.match(page, /<div class="search-results" id="search-results" role="listbox" aria-label="Results"><\/div>/, "the listbox starts empty");
  const box = fs.readFileSync(path.join(DIST, "search.js"), "utf8");
  assert.match(box, /status\.append\(p\)/, "a note goes to the status");
  assert.doesNotMatch(box, /list\.append\(note\(/, "a note in the listbox");
  assert.match(box, /setAttribute\('role', 'group'\)/, "a group of options per area");
  assert.match(box, /aria-labelledby/, "named by its heading");
  assert.doesNotMatch(box, /list\.append\(out\)/, "the way out in the listbox");
});

test("a failed index is tried again on the next focus, and a hanging one is given up", () => {
  const box = fs.readFileSync(path.join(DIST, "search.js"), "utf8");
  assert.match(box, /AbortSignal\.timeout\(INDEX_TIMEOUT\)/, "a timeout on the fetch");
  assert.match(box, /loadIndex\(INDEX, \{ fetchFn: withTimeout \}\)/, "handed to the matcher's loader");
  assert.match(box, /if \(retry && failed && !loading\) failed = false;/, "a failure is not for the rest of the visit");
  assert.match(box, /addEventListener\('focus', \(\) => \{ ensureIndex\(true\)/, "the next focus retries");
});

test("the matcher is the docs' file, and the check that says so", async () => {
  const { compare, SOURCE_URL } = await import("../scripts/check-search-engine.mjs");
  assert.equal(SOURCE_URL, "https://raw.githubusercontent.com/abap2UI5/docs/main/scripts/lib/search-engine.js");
  const serve = (text) => async () => ({ ok: true, status: 200, text: async () => text });
  assert.equal((await compare({ fetchFn: serve("x"), copy: "x" })).verdict, "same");
  assert.equal((await compare({ fetchFn: serve("y"), copy: "x" })).verdict, "different");
  assert.deepEqual(await compare({ fetchFn: async () => { throw new Error("offline"); }, copy: "x" }), { verdict: "unreachable", why: "offline" });
  assert.equal((await compare({ fetchFn: async () => ({ ok: false, status: 404 }), copy: "x" })).verdict, "unreachable");
});

test("everything the page loads is in dist/", () => {
  const refs = [...html.matchAll(/\s(?:src|href)="([^"#]+)"/g)].map((m) => m[1]).filter((u) => u.startsWith("/"));
  assert.ok(refs.length >= 4, "the stylesheet, the logo, the icons, the font");
  for (const ref of refs) {
    const file = path.join(DIST, ref.slice(1) || "index.html");
    const target = fs.existsSync(file) && fs.statSync(file).isDirectory() ? path.join(file, "index.html") : file;
    assert.ok(fs.existsSync(target), `${ref} is not in dist/`);
  }
  // the font the stylesheet declares
  const css = fs.readFileSync(path.join(DIST, refs.find((r) => r.endsWith(".css")).slice(1)), "utf8");
  for (const m of css.matchAll(/url\("(\/[^"]+)"\)/g)) assert.ok(fs.existsSync(path.join(DIST, m[1].slice(1))), `${m[1]} is not in dist/`);
  // nothing from a CDN: the policy would refuse it anyway
  for (const m of html.matchAll(/\s(?:src)="(https?:[^"]+)"/g)) assert.fail(`loads ${m[1]}`);
  assert.doesNotMatch(html, /rel="stylesheet" href="https?:/);
});

test("every tile leaves the page, to a site of the project or a channel of the community", () => {
  const tiles = [...html.matchAll(/<a class="tile[^"]*" href="([^"]+)"/g)].map((m) => m[1]);
  const opened = [...html.matchAll(/<a class="tile" href="[^"]+" target="_blank" rel="noopener"/g)].length;
  const inside = [...html.matchAll(/<a class="tile inside" href="([^"]+)">/g)].map(m => m[1]);
  assert.deepEqual(inside, [
    "https://abap2ui5.github.io/docs/",
    "https://abap2ui5.github.io/docs-manager/",
    "https://abap2ui5.github.io/docs-insights/",
    "https://abap2ui5.github.io/samples-site/",
    "https://abap2ui5-addons.github.io/",
  ]);
  assert.equal(opened + inside.length, tiles.length, "every other tile opens in a new tab");
  const row = html.match(/<ul class="links">([\s\S]*?)<\/ul>/);
  assert.ok(row, "the community is a row of links");
  const links = [...row[1].matchAll(/<a href="([^"]+)" target="_blank" rel="noopener"/g)].map((m) => m[1]);
  assert.equal(links.length, 5, "five community links, each in a new tab");
  tiles.push(...links);
  assert.ok(tiles.length >= 12, `${tiles.length} tiles and links`);
  for (const href of tiles) assert.match(href, /^https:\/\//, `${href} stays on the page`);
  const hosts = ["abap2ui5.github.io", "abap2ui5-addons.github.io", "github.com/abap2UI5", "abapgit.slack.com", "linkedin.com/company/abap2ui5", "community.sap.com", "bsky.app"];
  for (const href of tiles) assert.ok(hosts.some((h) => href.includes(h)), `${href} is not one of the project's places`);
});

test("the canonical address is the published one", () => {
  assert.match(html, /<link rel="canonical" href="https:\/\/abap2ui5\.github\.io\/">/);
});

test("the page is a signpost, not a manual", () => {
  // a reader scans it: the visible text outside the code sample stays short
  const open = html.replace(/<head>[\s\S]*?<\/head>/, "").replace(/<[^>]+>/g, " ");
  const words = open.trim().split(/\s+/).length;
  assert.ok(words <= 500, `${words} words on the page`);
});

test("the search as a page: /search/?q=, the same box and script, and the browser can add it", () => {
  const page = fs.readFileSync(path.join(DIST, "search", "index.html"), "utf8");
  assert.match(page, /<div class="search" id="search" role="search" data-mode="page" hidden>/, "the box, in page mode");
  const scripts = [...page.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  assert.equal(scripts.length, 1, "the one script");
  assert.match(scripts[0][1], /src="\/search\.js"/);
  assert.match(page, /<link rel="canonical" href="https:\/\/abap2ui5\.github\.io\/search\/">/);
  for (const doc of [html, page]) {
    assert.match(doc, /<link rel="search" type="application\/opensearchdescription\+xml" title="abap2UI5" href="\/opensearch\.xml">/, "the browser finds the search");
  }
  const os = fs.readFileSync(path.join(DIST, "opensearch.xml"), "utf8");
  assert.match(os, /template="https:\/\/abap2ui5\.github\.io\/search\/\?q=\{searchTerms\}"/, "the template is the page");
  const box = fs.readFileSync(path.join(DIST, "search.js"), "utf8");
  assert.match(box, /new URLSearchParams\(location\.search\)\.get\('q'\)/, "the page reads its query from the address");
  assert.match(box, /\/search\/\?q=/, "the box on the home page leads to all results");
});

test("the old addresses of renamed sites land on the 404 page, which forwards them", async () => {
  const page = fs.readFileSync(path.join(DIST, "404.html"), "utf8");
  assert.match(page, /<script type="module" src="\/moved\.js"><\/script>/, "the forwarder");
  assert.match(page, /<meta name="robots" content="noindex">/);
  assert.match(page, /href="\/docs-insights\/"/, "a link for a reader without script");
  assert.doesNotMatch(page, /\son[a-z]+=|\sstyle="/i, "nothing inline");
  const { movedTo } = await import(path.join(DIST, "moved.js"));
  assert.equal(movedTo("/insights/23-the-draft"), "/docs-insights/23-the-draft");
  assert.equal(movedTo("/why"), "/docs-manager/");
  assert.equal(movedTo("/why/faq/"), "/docs-manager/faq/");
  assert.equal(movedTo("/playground/ai/"), "/browser-playground/ai/");
  assert.equal(movedTo("/layout-editor/"), "/browser-layout-editor/");
  assert.equal(movedTo("/whyever/"), null, "a path that only starts like one");
  assert.equal(movedTo("/docs/x"), null);
});
