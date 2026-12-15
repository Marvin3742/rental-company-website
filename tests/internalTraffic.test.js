// Run with: npm test
// Runs the Google tag snippet from index.html in a sandbox to check that the
// owner's own browsers (any that opened /admin) never load gtag.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const snippet = html.match(/<script>\s*(window\.dataLayer[\s\S]*?)<\/script>/)[1];

function runSnippet(pathname, stored = {}, { storageThrows = false } = {}) {
  const store = { ...stored };
  const appended = [];
  const localStorage = {
    getItem: (k) => {
      if (storageThrows) throw new Error("blocked");
      return k in store ? store[k] : null;
    },
    setItem: (k, v) => {
      if (storageThrows) throw new Error("blocked");
      store[k] = String(v);
    },
  };
  const window = {};
  const context = {
    window,
    location: { pathname },
    localStorage,
    document: { createElement: () => ({}), head: { appendChild: (el) => appended.push(el) } },
  };
  window.dataLayer = undefined;
  vm.runInNewContext(snippet.replace(/window\.dataLayer/g, "dataLayer"), Object.assign(context, { dataLayer: undefined }));
  const commands = (context.dataLayer || []).map((args) => [...args]);
  return {
    loadedTag: appended.some((el) => /gtag\/js\?id=G-NF7TYV70D2/.test(el.src)),
    configured: commands.some((c) => c[0] === "config" && c[1] === "G-NF7TYV70D2"),
    flag: store.solimar_internal ?? null,
  };
}

test("a normal visitor gets the Google tag", () => {
  const r = runSnippet("/rentals");
  assert.equal(r.loadedTag, true);
  assert.equal(r.configured, true);
  assert.equal(r.flag, null);
});

test("opening /admin flags the browser and skips the tag", () => {
  for (const path of ["/admin", "/admin/bookings"]) {
    const r = runSnippet(path);
    assert.equal(r.loadedTag, false, path);
    assert.equal(r.configured, false, path);
    assert.equal(r.flag, "1", path);
  }
});

test("a flagged browser skips the tag on public pages too", () => {
  const r = runSnippet("/", { solimar_internal: "1" });
  assert.equal(r.loadedTag, false);
  assert.equal(r.configured, false);
});

test("blocked storage: public pages still track, /admin still doesn't", () => {
  assert.equal(runSnippet("/", {}, { storageThrows: true }).loadedTag, true);
  assert.equal(runSnippet("/admin", {}, { storageThrows: true }).loadedTag, false);
});
