import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";

test("Ana sayfa: Test Botları tanıtımı, canonical, CSP uyumu, çerez bandı, bekleme listesi ve yasal bağlantılar", async () => {
  const page = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(page, /rel="canonical" href="https:\/\/olvex.com.tr\/"/);
  assert.match(page, /property="og:url" content="https:\/\/olvex.com.tr\/"/);
  assert.match(page, /<title>Test Botları/);
  // _headers: script-src 'self' ve style-src 'self'; satır içi betik ve stil bloğu olmamalı.
  assert.doesNotMatch(page, /<script>|<script type="module">|<style>|\son[a-z]+="/);
  assert.match(page, /src="\/assets\/site-cookie-banner.js"/);
  assert.match(page, /href="mailto:deneme5dy@gmail.com\?/);
  for (const link of ["/privacy.html", "/terms.html", "/cookies.html", "/pre-information.html", "/distance-service-agreement.html", "/subscription-terms.html", "/contact.html", "/login.html"]) {
    assert.ok(page.includes(`href="${link}"`), link);
  }
  assert.ok((await stat(new URL("../assets/botlar.css",import.meta.url))).size > 500);
  assert.ok((await stat(new URL("../assets/botlar.js",import.meta.url))).size > 100);
});

test("SEO: robots, sitemap ve formların noindex uyarıları deploy dosyalarına dahildir", async () => {
  const robots = await readFile(new URL("../robots.txt",import.meta.url), "utf8");
  const build = await readFile(new URL("../scripts/build.mjs",import.meta.url), "utf8");
  const fixture = await readFile(new URL("./local.mjs",import.meta.url), "utf8");
  assert.match(robots,/Sitemap: https:\/\/olvex.com.tr\/sitemap.xml/);
  assert.match(build,/"robots.txt"/);
  assert.match(fixture,/"robots.txt"/);
  for (const name of ["login.html","register.html","setup.html"]) {
    const s = await readFile(new URL("../"+name,import.meta.url),"utf8");
    assert.match(s,/name="robots" content="noindex, nofollow"/);
  }
});
