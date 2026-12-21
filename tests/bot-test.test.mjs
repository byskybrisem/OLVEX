import test from "node:test";
import assert from "node:assert/strict";
import { adresDogrula, sonucCoz, kimlikUret, dogrulamaUret, belirtecGecerli, txtDogrula, imzaAnahtari } from "../functions/_lib/bot-test.js";
import { onRequestPost, onRequestGet, bagimliliklar } from "../functions/api/bot-test/index.js";
import { onRequestPost as dogrulamaPost } from "../functions/api/bot-test/dogrulama.js";
import { HttpError } from "../functions/_lib/http.js";

const env = { BOT_TEST_GITHUB_TOKEN: "deneme-anahtari", DB: {} };
const ANAHTAR = imzaAnahtari(env);
const HEDEF = "https://test.ornek-sahip.com";

function ortam({ kullanici = { id: 7 }, txt = [], yonlendir = null, gunlukIs = 0 } = {}) {
  const cagrilar = [];
  bagimliliklar.requireUser = async () => { if (!kullanici) throw new HttpError(401, "Oturum yok"); return kullanici; };
  bagimliliklar.fetch = async (url, secenek = {}) => {
    const u = String(url);
    cagrilar.push({ url: u, method: secenek.method || "GET", body: secenek.body });
    if (u.startsWith("https://cloudflare-dns.com/")) return Response.json({ Answer: txt.map((t) => ({ type: 16, data: `"${t}"` })) });
    if (u.includes("/dispatches")) return new Response(null, { status: 204 });
    if (u.includes("/actions/workflows/")) return Response.json({ workflow_runs: Array.from({ length: gunlukIs }, () => ({ status: "completed", display_title: "site x" })) });
    if (u.startsWith(HEDEF)) return yonlendir ? new Response(null, { status: 302, headers: { Location: yonlendir } }) : new Response("ok");
    throw new Error("beklenmeyen istek " + u);
  };
  return cagrilar;
}
const istek = (url) => new Request("https://olvex.com.tr/api/bot-test", { method: "POST", headers: { Origin: "https://olvex.com.tr", "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
const gonderildi = (c) => c.some((x) => x.url.includes("/dispatches"));

test("Test Botları: yalnız https ve herkese açık adresler", () => {
  assert.equal(adresDogrula("https://ornek.lovable.app/#x").url, "https://ornek.lovable.app/");
  for (const kotu of ["", "http://ornek.com", "ftp://a.com", "https://localhost:3000", "https://192.168.1.5", "https://10.0.0.1",
    "https://u:p@a.com", "https://169.254.169.254/", "https://intranet", "javascript:alert(1)"]) assert.ok(adresDogrula(kotu).hata, kotu);
});

test("Sahiplik belirteci hesaba, tam origin'e ve süreye bağlı; değiştirilemez", async () => {
  const simdi = Date.now();
  const { belirtec } = await dogrulamaUret(ANAHTAR, "7", HEDEF, simdi);
  assert.ok(await belirtecGecerli(ANAHTAR, "7", HEDEF, belirtec, simdi));
  assert.equal(await belirtecGecerli(ANAHTAR, "8", HEDEF, belirtec, simdi), false, "başka hesap");
  assert.equal(await belirtecGecerli(ANAHTAR, "7", HEDEF + ":8443", belirtec, simdi), false, "başka port");
  assert.equal(await belirtecGecerli(ANAHTAR, "7", "https://baska.ornek-sahip.com", belirtec, simdi), false, "başka alt alan");
  assert.equal(await belirtecGecerli(ANAHTAR, "7", HEDEF, belirtec, simdi + 8 * 24 * 3600 * 1000), false, "süresi dolmuş");
  assert.equal(await belirtecGecerli("baska-anahtar", "7", HEDEF, belirtec, simdi), false, "başka imza anahtarı");
  const bozuk = belirtec.slice(0, -1) + (belirtec.endsWith("a") ? "b" : "a");
  assert.equal(await belirtecGecerli(ANAHTAR, "7", HEDEF, bozuk, simdi), false, "değiştirilmiş");
  const iki = await dogrulamaUret(ANAHTAR, "7", HEDEF, simdi);
  assert.notEqual(iki.belirtec, belirtec, "rastgele");
  assert.equal(await txtDogrula(ANAHTAR, "7", HEDEF, ["v=spf1 -all", `testbotlari=${belirtec}`], simdi), belirtec);
});

test("Doğrulanmamış hedef hiçbir test başlatmaz", async () => {
  const c = ortam({ txt: ["baska-kayit"] });
  const r = await onRequestPost({ request: istek(HEDEF + "/"), env });
  assert.equal(r.status, 403);
  assert.equal(gonderildi(c), false);
});

test("Başka hesabın kaydı bu hesaba yetki vermez", async () => {
  const { belirtec } = await dogrulamaUret(ANAHTAR, "99", HEDEF);
  const c = ortam({ txt: [`testbotlari=${belirtec}`] });
  assert.equal((await onRequestPost({ request: istek(HEDEF + "/"), env })).status, 403);
  assert.equal(gonderildi(c), false);
});

test("Kapsam dışına yönlendiren hedef test başlatmaz", async () => {
  const { belirtec } = await dogrulamaUret(ANAHTAR, "7", HEDEF);
  const c = ortam({ txt: [`testbotlari=${belirtec}`], yonlendir: "https://kotu.example.net/giris" });
  const r = await onRequestPost({ request: istek(HEDEF + "/"), env });
  assert.equal(r.status, 400);
  assert.equal(gonderildi(c), false);
});

test("Giriş yapmamış kullanıcı ve kapalı servis hiçbir istek yapmaz", async () => {
  let c = ortam({ kullanici: null });
  assert.equal((await onRequestPost({ request: istek(HEDEF + "/"), env })).status, 401);
  assert.equal(c.length, 0);
  c = ortam();
  const r = await onRequestPost({ request: istek(HEDEF + "/"), env: {} });
  assert.equal(r.status, 503);
  assert.equal((await r.json()).durum, "kapali");
  assert.equal((await onRequestGet({ request: new Request("https://olvex.com.tr/api/bot-test?kimlik=abc"), env: {} })).status, 503);
  assert.equal(c.length, 0);
});

test("Kotalar korunuyor: günlük sınır dolunca test başlamaz", async () => {
  const { belirtec } = await dogrulamaUret(ANAHTAR, "7", HEDEF);
  const c = ortam({ txt: [`testbotlari=${belirtec}`], gunlukIs: 30 });
  assert.equal((await onRequestPost({ request: istek(HEDEF + "/"), env })).status, 429);
  assert.equal(gonderildi(c), false);
});

test("Doğrulanmış hedef: test kapsam ve belirteçle başlatılır", async () => {
  const { belirtec } = await dogrulamaUret(ANAHTAR, "7", HEDEF);
  const c = ortam({ txt: [`testbotlari=${belirtec}`] });
  const r = await onRequestPost({ request: istek(HEDEF + "/uygulama"), env });
  assert.equal(r.status, 202);
  const gonder = c.find((x) => x.url.includes("/dispatches"));
  const girdi = JSON.parse(gonder.body).inputs;
  assert.equal(girdi.kapsam, HEDEF);
  assert.equal(girdi.belirtec, belirtec);
  assert.equal(girdi.url, HEDEF + "/uygulama");
  assert.match((await r.json()).kimlik, /^[a-f0-9]{12}$/);
});

test("Doğrulama kaydı yalnız giriş yapmış hesaba ve https hedefe verilir", async () => {
  ortam();
  const r = await dogrulamaPost({ request: istek(HEDEF + "/a"), env });
  const v = await r.json();
  assert.equal(v.kayitAdi, "_testbotlari.test.ornek-sahip.com");
  assert.match(v.deger, /^testbotlari=\d{10}\.[a-f0-9]{32}\.[a-f0-9]{40}$/);
  assert.equal((await dogrulamaPost({ request: istek("http://test.ornek-sahip.com/"), env })).status, 400);
  ortam({ kullanici: null });
  assert.equal((await dogrulamaPost({ request: istek(HEDEF), env })).status, 401);
});

test("İş kaydındaki sonuç satırı çözülür", () => {
  const veri = { tamam: true, ozet: "Örnek", bulgular: [] };
  assert.deepEqual(sonucCoz("x\n2026Z ATM_SONUC_JSON " + Buffer.from(JSON.stringify(veri)).toString("base64") + "\n"), veri);
  assert.equal(sonucCoz("ATM_SONUC_JSON !!!"), null);
  assert.match(kimlikUret(), /^[a-f0-9]{12}$/);
});
