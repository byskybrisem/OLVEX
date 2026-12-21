import test from "node:test";
import assert from "node:assert/strict";
import { adresDogrula, sonucCoz, kimlikUret, kisiOzeti } from "../functions/_lib/bot-test.js";
import { onRequestPost, onRequestGet } from "../functions/api/bot-test.js";

test("Test Botları: yalnız herkese açık http(s) adresleri kabul edilir", () => {
  assert.equal(adresDogrula("https://ornek.lovable.app/#x").url, "https://ornek.lovable.app/");
  for (const kotu of ["", "ftp://a.com", "http://localhost:3000", "http://192.168.1.5", "http://10.0.0.1", "https://u:p@a.com",
    "http://169.254.169.254/", "https://olvex.com.tr/", "http://intranet", "javascript:alert(1)"]) {
    assert.ok(adresDogrula(kotu).hata, kotu);
  }
});

test("Test Botları: iş kaydındaki sonuç satırı çözülür, bozuk satır null döner", () => {
  const veri = { tamam: true, ozet: "Örnek özet", bulgular: [] };
  const satir = "2026-12-21T19:00:00Z ATM_SONUC_JSON " + Buffer.from(JSON.stringify(veri)).toString("base64");
  assert.deepEqual(sonucCoz("başka\n" + satir + "\nson"), veri);
  assert.equal(sonucCoz("ATM_SONUC_JSON !!!"), null);
  assert.equal(sonucCoz(""), null);
  assert.match(kimlikUret(), /^[a-f0-9]{12}$/);
});

test("Test Botları: anahtar yokken kutu kapalı kalır, hiçbir dış istek yapılmaz", async () => {
  const istek = new Request("https://olvex.com.tr/api/bot-test", { method: "POST", headers: { Origin: "https://olvex.com.tr", "Content-Type": "application/json" }, body: "{}" });
  const r = await onRequestPost({ request: istek, env: {} });
  assert.equal(r.status, 503);
  assert.equal((await r.json()).durum, "kapali");
  const g = await onRequestGet({ request: new Request("https://olvex.com.tr/api/bot-test?kimlik=abc"), env: {} });
  assert.equal(g.status, 503);
  assert.match(await kisiOzeti("1.2.3.4", "anahtar"), /^[a-f0-9]{8}$/);
});
