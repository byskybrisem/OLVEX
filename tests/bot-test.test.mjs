import test from "node:test";
import assert from "node:assert/strict";
import { adresDogrula, sonucCoz, kimlikUret, kodUret, kodGecerli, yetkiUret, yetkiCoz, imzaAnahtari, DEMO } from "../functions/_lib/bot-test.js";
import { onRequestPost, onRequestGet, bagimliliklar } from "../functions/api/bot-test/index.js";
import { onRequestPost as kodAl } from "../functions/api/bot-test/dogrulama.js";
import { onRequestPost as dogrula } from "../functions/api/bot-test/dogrula.js";
import { onRequestPost as demo } from "../functions/api/bot-test/demo.js";
import { HttpError } from "../functions/_lib/http.js";

const HEDEF = "https://test.ornek-sahip.com";
function sahteDb() {
  const kullanilan = new Set();
  return { prepare: () => ({ bind: (k) => ({ run: async () => { const yeni = !kullanilan.has(k); kullanilan.add(k); return { meta: { changes: yeni ? 1 : 0 } }; } }) }) };
}
let env;
function ortam({ kullanici = { id: 7 }, dosya = null, dosyaDurum = 200, txt = [], yonlendir = null, gunlukIs = 0, isler = [] } = {}) {
  const cagrilar = [];
  env = { BOT_TEST_GITHUB_TOKEN: "deneme-anahtari", DB: env?.DB || sahteDb() };
  bagimliliklar.simdi = () => Date.now();
  bagimliliklar.requireUser = async () => { if (!kullanici) throw new HttpError(401, "Oturum yok"); return kullanici; };
  bagimliliklar.fetch = async (url, secenek = {}) => {
    const u = String(url);
    cagrilar.push({ url: u, method: secenek.method || "GET", body: secenek.body, redirect: secenek.redirect });
    if (u.startsWith("https://cloudflare-dns.com/")) return Response.json({ Answer: txt.map((t) => ({ type: 16, data: `"${t}"` })) });
    if (u.includes("/dispatches")) return new Response(null, { status: 204 });
    if (u.includes("/actions/workflows/") && u.includes("created=")) return Response.json({ workflow_runs: Array.from({ length: gunlukIs }, () => ({ status: "completed", display_title: "site x" })) });
    if (u.includes("/actions/workflows/")) return Response.json({ workflow_runs: isler });
    if (u === HEDEF + "/.well-known/testbotlari.txt") return dosya == null ? new Response("yok", { status: 404 }) : new Response(dosya, { status: dosyaDurum, headers: dosyaDurum === 302 ? { Location: "https://baska.example.net/x" } : {} });
    if (u.startsWith(HEDEF)) return yonlendir ? new Response(null, { status: 302, headers: { Location: yonlendir } }) : new Response("ok");
    throw new Error("beklenmeyen istek " + u);
  };
  return cagrilar;
}
const istek = (yol, govde) => new Request("https://olvex.com.tr" + yol, { method: "POST", headers: { Origin: "https://olvex.com.tr", "Content-Type": "application/json" }, body: JSON.stringify(govde) });
const gonderildi = (c) => c.filter((x) => x.url.includes("/dispatches"));
const anahtar = () => imzaAnahtari({ BOT_TEST_GITHUB_TOKEN: "deneme-anahtari" });

async function dogrulanmisYetki(hesap = "7", origin = HEDEF) {
  const { kod } = await kodUret(anahtar(), hesap, origin);
  return { kod, yetki: (await yetkiUret(anahtar(), hesap, origin, "dosya", kod)).yetki };
}

test("Adres: yalnız https, alan adı; özel ağ ve IP kabul edilmez", () => {
  assert.equal(adresDogrula("https://ornek.lovable.app/#x").url, "https://ornek.lovable.app/");
  for (const kotu of ["", "http://ornek.com", "https://localhost:3000", "https://192.168.1.5", "https://8.8.8.8", "https://10.0.0.1",
    "https://[::1]/", "https://u:p@a.com", "https://169.254.169.254/", "https://intranet", "https://x.internal", "javascript:alert(1)"]) assert.ok(adresDogrula(kotu).hata, kotu);
});

test("Kod ve yetki hesaba, tam origin'e ve süreye bağlı; değiştirilemez", async () => {
  const simdi = Date.now();
  const { kod } = await kodUret(anahtar(), "7", HEDEF, simdi);
  assert.ok(await kodGecerli(anahtar(), "7", HEDEF, kod, simdi));
  assert.equal(await kodGecerli(anahtar(), "8", HEDEF, kod, simdi), false);
  assert.equal(await kodGecerli(anahtar(), "7", HEDEF + ":8443", kod, simdi), false);
  assert.equal(await kodGecerli(anahtar(), "7", HEDEF, kod, simdi + 25 * 3600 * 1000), false, "24 saat sonra geçersiz");
  const { yetki } = await yetkiUret(anahtar(), "7", HEDEF, "dosya", kod, simdi);
  assert.deepEqual(await yetkiCoz(anahtar(), "7", HEDEF, yetki, simdi), { kanit: "dosya", kod });
  assert.equal(await yetkiCoz(anahtar(), "8", HEDEF, yetki, simdi), null);
  assert.equal(await yetkiCoz(anahtar(), "7", "https://baska.ornek-sahip.com", yetki, simdi), null);
  assert.equal(await yetkiCoz(anahtar(), "7", HEDEF, yetki.replace("~dosya~", "~dns~"), simdi), null);
  assert.equal(await yetkiCoz(anahtar(), "7", HEDEF, yetki, simdi + 8 * 24 * 3600 * 1000), null);
});

test("Kod alma: giriş yapmış hesaba dosya talimatı (varsayılan) ve DNS alternatifi", async () => {
  ortam();
  const v = await (await kodAl({ request: istek("/api/bot-test/dogrulama", { url: HEDEF + "/a" }), env })).json();
  assert.equal(v.dosya.tamAdres, HEDEF + "/.well-known/testbotlari.txt");
  assert.match(v.dosya.icerik, /^testbotlari-kod=\d{10}\.[a-f0-9]{32}\.[a-f0-9]{40}$/);
  assert.ok(v.dosya.talimat.tr.includes(v.dosya.icerik) && !v.dosya.talimat.tr.includes("\n"), "tek satır talimat");
  assert.equal(v.dns.kayitAdi, "_testbotlari.test.ornek-sahip.com");
  ortam({ kullanici: null });
  assert.equal((await kodAl({ request: istek("/api/bot-test/dogrulama", { url: HEDEF }), env })).status, 401);
});

test("Doğru doğrulama: dosyadaki geçerli kod yetki verir, ikinci kullanım reddedilir", async () => {
  env = undefined;
  const { kod } = await kodUret(anahtar(), "7", HEDEF);
  const c = ortam({ dosya: `testbotlari-kod=${kod}\n` });
  const r = await dogrula({ request: istek("/api/bot-test/dogrula", { url: HEDEF + "/", yontem: "dosya" }), env });
  assert.equal(r.status, 200);
  const v = await r.json();
  assert.ok(await yetkiCoz(anahtar(), "7", HEDEF, v.yetki));
  assert.equal(c.find((x) => x.url.endsWith("/.well-known/testbotlari.txt")).redirect, "manual", "yönlendirme izlenmez");
  ortam({ dosya: `testbotlari-kod=${kod}\n` });
  assert.equal((await dogrula({ request: istek("/api/bot-test/dogrula", { url: HEDEF + "/", yontem: "dosya" }), env })).status, 409, "tek kullanımlık");
});

test("Doğru doğrulama: DNS TXT alternatifi çalışır", async () => {
  const { kod } = await kodUret(anahtar(), "7", HEDEF);
  ortam({ txt: [`testbotlari-kod=${kod}`] });
  assert.equal((await dogrula({ request: istek("/api/bot-test/dogrula", { url: HEDEF, yontem: "dns" }), env })).status, 200);
});

test("Yanlış doğrulama: başka hesabın kodu, süresi dolmuş kod, yönlendiren ya da eksik dosya yetki vermez", async () => {
  const baskasi = (await kodUret(anahtar(), "99", HEDEF)).kod;
  const eski = (await kodUret(anahtar(), "7", HEDEF, Date.now() - 25 * 3600 * 1000)).kod;
  const iyi = (await kodUret(anahtar(), "7", HEDEF)).kod;
  for (const [ad, secenek] of [["başka hesap", { dosya: `testbotlari-kod=${baskasi}` }], ["süresi dolmuş", { dosya: `testbotlari-kod=${eski}` }],
    ["yönlendiren dosya", { dosya: `testbotlari-kod=${iyi}`, dosyaDurum: 302 }], ["dosya yok", {}], ["başka origin için kod", { dosya: `testbotlari-kod=${(await kodUret(anahtar(), "7", "https://baska.ornek-sahip.com")).kod}` }]]) {
    ortam(secenek);
    const r = await dogrula({ request: istek("/api/bot-test/dogrula", { url: HEDEF, yontem: "dosya" }), env });
    assert.equal(r.status, 403, ad);
  }
});

test("Yetkisiz hedef hiçbir test başlatmaz", async () => {
  const { kod, yetki } = await dogrulanmisYetki();
  const durumlar = [
    ["yetki yok", {}, { url: HEDEF + "/" }, 403],
    ["başka origin'in yetkisiyle", { dosya: `testbotlari-kod=${kod}` }, { url: "https://baska.ornek-sahip.com/", yetki }, 403],
    ["başka hesap", { kullanici: { id: 8 }, dosya: `testbotlari-kod=${kod}` }, { url: HEDEF + "/", yetki }, 403],
    ["kanıt kaldırılmış", { dosya: "bos" }, { url: HEDEF + "/", yetki }, 403],
    ["kapsam dışı yönlendirme", { dosya: `testbotlari-kod=${kod}`, yonlendir: "https://kotu.example.net/" }, { url: HEDEF + "/", yetki }, 400],
    ["özel ağ", { dosya: `testbotlari-kod=${kod}` }, { url: "https://192.168.1.10/", yetki }, 400],
    ["http", { dosya: `testbotlari-kod=${kod}` }, { url: "http://test.ornek-sahip.com/", yetki }, 400],
    ["giriş yok", { kullanici: null }, { url: HEDEF + "/", yetki }, 401],
    ["günlük kota dolu", { dosya: `testbotlari-kod=${kod}`, gunlukIs: 30 }, { url: HEDEF + "/", yetki }, 429]
  ];
  for (const [ad, secenek, govde, beklenen] of durumlar) {
    const c = ortam(secenek);
    const r = await onRequestPost({ request: istek("/api/bot-test", govde), env });
    assert.equal(r.status, beklenen, ad);
    assert.equal(gonderildi(c).length, 0, ad);
  }
});

test("Doğrulanmış hedef: test kapsam, kanıt türü ve kodla başlatılır", async () => {
  const { kod, yetki } = await dogrulanmisYetki();
  const c = ortam({ dosya: `testbotlari-kod=${kod}` });
  const r = await onRequestPost({ request: istek("/api/bot-test", { url: HEDEF + "/uygulama", yetki }), env });
  assert.equal(r.status, 202);
  const girdi = JSON.parse(gonderildi(c)[0].body).inputs;
  assert.deepEqual([girdi.url, girdi.kapsam, girdi.kanit, girdi.kod], [HEDEF + "/uygulama", HEDEF, "dosya", kod]);
});

test("Demoyu dene: giriş istemez, hedef sabit, ziyaretçi adres seçemez", async () => {
  const c = ortam({ kullanici: null });
  const r = await demo({ request: istek("/api/bot-test/demo", { url: "https://kotu.example.net/" }), env });
  assert.equal(r.status, 202);
  const girdi = JSON.parse(gonderildi(c)[0].body).inputs;
  assert.equal(girdi.url, DEMO.url);
  assert.equal(girdi.kapsam, DEMO.origin);
  assert.equal(girdi.demo, "1");
});

test("Demoyu dene: son 6 saatteki demo sonucu yeniden kullanılır, yeni test başlamaz", async () => {
  const yakin = new Date(Date.now() - 3600 * 1000).toISOString();
  let c = ortam({ isler: [{ display_title: "site abcdefabcdef demo", status: "completed", conclusion: "success", created_at: yakin }] });
  let v = await (await demo({ request: istek("/api/bot-test/demo", {}), env })).json();
  assert.equal(v.kimlik, "abcdefabcdef"); assert.equal(v.onbellek, true); assert.equal(gonderildi(c).length, 0);
  c = ortam({ isler: [{ display_title: "site 111111111111 demo", status: "in_progress", created_at: yakin }] });
  v = await (await demo({ request: istek("/api/bot-test/demo", {}), env })).json();
  assert.equal(v.kimlik, "111111111111"); assert.equal(gonderildi(c).length, 0);
  const eski = new Date(Date.now() - 7 * 3600 * 1000).toISOString();
  c = ortam({ isler: [{ display_title: "site 222222222222 demo", status: "completed", conclusion: "success", created_at: eski }] });
  assert.equal((await demo({ request: istek("/api/bot-test/demo", {}), env })).status, 202);
  assert.equal(gonderildi(c).length, 1);
  c = ortam({ gunlukIs: 30 });
  assert.equal((await demo({ request: istek("/api/bot-test/demo", {}), env })).status, 429);
  assert.equal(gonderildi(c).length, 0);
});

test("Kapalı servis hiçbir istek yapmaz; demo sonucu herkese, özel sonuç girişe açık", async () => {
  const c = ortam();
  for (const [f, yol] of [[onRequestPost, "/api/bot-test"], [demo, "/api/bot-test/demo"], [kodAl, "/api/bot-test/dogrulama"], [dogrula, "/api/bot-test/dogrula"]]) {
    const r = await f({ request: istek(yol, { url: HEDEF }), env: {} });
    assert.equal(r.status, 503, yol);
  }
  assert.equal(c.length, 0);
  ortam({ kullanici: null, isler: [{ display_title: "site aaaaaaaaaaaa kx", status: "in_progress" }, { display_title: "site bbbbbbbbbbbb demo", status: "in_progress" }] });
  assert.equal((await onRequestGet({ request: new Request("https://olvex.com.tr/api/bot-test?kimlik=aaaaaaaaaaaa"), env })).status, 401);
  assert.equal((await onRequestGet({ request: new Request("https://olvex.com.tr/api/bot-test?kimlik=bbbbbbbbbbbb"), env })).status, 200);
});

test("İş kaydındaki sonuç satırı çözülür", () => {
  const veri = { tamam: true, ozet: "Örnek", bulgular: [] };
  assert.deepEqual(sonucCoz("x\n2026Z ATM_SONUC_JSON " + Buffer.from(JSON.stringify(veri)).toString("base64") + "\n"), veri);
  assert.equal(sonucCoz("ATM_SONUC_JSON !!!"), null);
  assert.match(kimlikUret(), /^[a-f0-9]{12}$/);
});
