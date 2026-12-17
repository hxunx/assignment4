"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

// Lightweight DOM and storage doubles: verify the event handlers without browser dependencies.
const html = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
const script = fs.readFileSync(path.join(__dirname, "../script.js"), "utf8");
function setup(saved = new Map()) {
  const nodes = new Map();
  class Element {
    constructor(tag) {
      this.tag = tag; this.children = []; this.listeners = {}; this.textContent = "";
      this.value = ""; this.hidden = false; this.validity = "";
    }
    get valueAsNumber() { return this.value === "" ? NaN : Number(this.value); }
    addEventListener(event, callback) { this.listeners[event] = callback; }
    fire(event) { this.listeners[event]?.({ target: this, preventDefault() {} }); }
    append(...nodes) { this.children.push(...nodes); }
    replaceChildren(...nodes) { this.children = nodes; }
    setAttribute(key, value) { this[key] = value; }
    focus() {}
    setCustomValidity(value) { this.validity = value; }
    reportValidity() { return !this.validity; }
    reset() { get("song-title").value = ""; get("song-readiness").value = "needs"; get("song-minutes").value = "15"; }
  }
  for (const match of html.matchAll(/id="([^"]+)"/g)) nodes.set(match[1], new Element(match[1]));
  const get = id => nodes.get(id);
  get("song-readiness").value = "needs";
  get("song-minutes").value = "15";
  get("readiness-filter").value = "all";
  get("session-minutes").value = "60";
  const localStorage = { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) };
  const document = { getElementById: get, createElement: tag => new Element(tag) };
  vm.runInNewContext(script, { document, localStorage, console, crypto: { randomUUID: () => "test-added" } });
  return { get, saved };
}

test("add, edit, filter, generate, remove and reload update the UI", () => {
  const { get, saved } = setup();
  assert.equal(get("song-count").textContent, 3);
  assert.equal(get("total-minutes").textContent, 55);
  get("song-title").value = "Custom song";
  get("song-readiness").value = "ready";
  get("song-minutes").value = "8";
  get("song-form").fire("submit");
  assert.equal(get("song-count").textContent, 4);
  assert.equal(get("ready-count").textContent, 2);
  assert.equal(get("total-minutes").textContent, 63);

  get("readiness-filter").value = "ready";
  get("readiness-filter").fire("change");
  assert.equal(get("song-list").children.length, 2);
  const custom = get("song-list").children[1];
  custom.children[1].fire("click");
  assert.equal(get("song-title").value, "Custom song");
  get("song-readiness").value = "needs";
  get("song-minutes").value = "12";
  get("song-form").fire("submit");
  assert.equal(get("total-minutes").textContent, 67);
  assert.equal(get("ready-count").textContent, 1);
  assert.equal(get("song-list").children.length, 1);

  get("session-minutes").value = "45";
  get("plan-form").fire("submit");
  const [summary,timeline,warning] = get("schedule").children;
  assert.match(summary.children[0].textContent,/45 min scheduled/);
  assert.equal(timeline.children.length,3);
  assert.ok(warning.children[1].children.length > 0);

  get("readiness-filter").value = "all";
  get("readiness-filter").fire("change");
  get("song-list").children[3].children[2].fire("click");
  assert.equal(get("song-count").textContent,3);
  assert.equal(get("total-minutes").textContent,55);
  assert.equal(setup(saved).get("song-count").textContent,3);
  assert.equal(setup(saved).get("total-minutes").textContent,55);
});

test("whitespace-only title does not add a song", () => {
  const { get } = setup();
  get("song-title").value = "   ";
  get("song-form").fire("submit");
  assert.equal(get("song-count").textContent, 3);
  assert.equal(get("song-title").validity, "Please enter a song title.");
});

test("empty saved setlist produces an empty display and planner message", () => {
  const { get } = setup(new Map([["setready-songs-v1","[]"]]));
  assert.equal(get("song-count").textContent, 0);
  get("plan-form").fire("submit");
  assert.match(get("schedule").children[0].textContent,/Add at least one song/);
});
