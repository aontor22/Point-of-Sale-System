import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const escapeHtml = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#x27;");

test("public compliance pages provide ordinary HTML identity and navigation without scripts or redirects", () => {
  for (const file of ["about.html", "privacy-policy.html", "terms-of-service.html"]) {
    const source = read(`frontend/public/${file}`);
    assert.match(source, /^<!doctype html>/i);
    assert.match(source, /<title>[^<]*Zensoft POS<\/title>/);
    assert.match(source, /<main><article>/);
    assert.match(source, /href="\/privacy-policy.html"/);
    assert.doesNotMatch(source, /<script\b|<iframe\b|http-equiv\s*=\s*["']refresh/i);
  }
  const about = read("frontend/public/about.html");
  for (const text of ["<h1>Zensoft POS</h1>", "businesses to manage sales", "without signing in", "gmail.send", "test-only mode", "href=\"/\"", "href=\"/login\""]) assert.ok(about.includes(text), text);
  assert.match(read("frontend/src/pages/LandingPage.jsx"), /href="\/about.html"/);
});

test("static legal policy sections exactly mirror the reviewed React legal content", () => {
  const source = read("frontend/src/pages/LegalPage.jsx");
  for (const [name, file] of [["privacy", "privacy-policy.html"], ["terms", "terms-of-service.html"]]) {
    const array = source.split(`const ${name} = [`)[1].split("\n];")[0];
    const sections = array.trim().split("\n").map(line => JSON.parse(line.trim().replace(/,$/, "")));
    const body = read(`frontend/public/${file}`);
    for (const [heading, content] of sections) assert.ok(body.includes(`<section><h2>${escapeHtml(heading)}</h2><p>${escapeHtml(content)}</p></section>`), heading);
    assert.ok(body.includes("mailto:udoychowdhury90413@gmail.com"));
  }
  const privacy = read("frontend/public/privacy-policy.html");
  for (const text of ["gmail.send", "Limited Use", "Retention and deletion", "https://myaccount.google.com/connections", "backend environment", "not intentionally persisted"]) assert.ok(privacy.includes(text), text);
});
