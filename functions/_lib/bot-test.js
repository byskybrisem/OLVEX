// Test Botları: sitedeki "Test et" kutusu. Botlar GitHub Actions'ta (herkese açık depo, ücretsiz) çalışır;
// bu katman yalnızca isteği doğrular, sınırları uygular ve sonucu iş kaydından okur. Veritabanı kullanmaz.
export const DEPO = "byskybrisem/ai-test-motoru";
export const IS_AKISI = "site-test.yml";
export const SINIR = { gunluk: 30, kisiBasi: 3, ayniAnda: 4 };

const OZEL = [/^localhost$/i, /\.local$/i, /\.internal$/i, /^127\./, /^10\./, /^192\.168\./, /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./, /^0\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./, /^\[?::1\]?$/, /^\[?f[cd]/i, /^\[?fe80/i];

export function adresDogrula(girdi) {
  let u;
  try { u = new URL(String(girdi || "").trim()); } catch { return { hata: "Geçerli bir adres yaz (https://...)." }; }
  if (u.protocol !== "https:") return { hata: "Yalnız https ile başlayan test ortamları test edilebilir." };
  if (u.username || u.password) return { hata: "Adreste kullanıcı adı ya da şifre olmamalı." };
  const h = u.hostname;
  // Özel ağlar ve çıplak IP adresleri kabul edilmez; test ortamı bir alan adıyla açılmalı.
  if (!h.includes(".") || OZEL.some((r) => r.test(h)) || /^\d+\.\d+\.\d+\.\d+$/.test(h) || h.startsWith("[")) return { hata: "Herkese açık bir alan adı gerekli (özel ağ ya da IP adresi olmaz)." };
  if (u.href.length > 300) return { hata: "Adres çok uzun." };
  u.hash = "";
  return { url: u.href, origin: u.origin, host: h };
}

export function kimlikUret() {
  const b = new Uint8Array(6);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

export async function kisiOzeti(ip, anahtar) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(anahtar), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const imza = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode("bot-test|" + ip)));
  return [...imza.slice(0, 4)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

// İş kaydında "ATM_SONUC_JSON <base64>" satırını bulur.
export function sonucCoz(kayit) {
  const m = /ATM_SONUC_JSON ([A-Za-z0-9+/=]+)/.exec(kayit || "");
  if (!m) return null;
  try {
    const bayt = Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bayt));
  } catch { return null; }
}


// --- Sahiplik doğrulaması (imzalı, süreli, tek kullanımlık; yeni veritabanı tablosu yok) ---
// 1) Kod: hesaba + tam origin'e bağlı, 24 saat geçerli, rastgele. Kullanıcı onu sitesine koyar:
//    varsayılan: https://<origin>/.well-known/testbotlari.txt  içeriği "testbotlari-kod=<kod>"
//    alternatif: DNS TXT _testbotlari.<alan>  değeri "testbotlari-kod=<kod>"
// 2) Doğrula: sunucu dosyayı/kaydı okur, kodu doğrular, tek kullanım için işaretler ve 7 günlük yetki verir.
// 3) Her test: yetki imzası + kanıtın hâlâ yerinde olduğu yeniden kontrol edilir.
export const DOGRULAMA = { dosyaYolu: "/.well-known/testbotlari.txt", dnsOnek: "_testbotlari", anahtar: "testbotlari-kod", kodSn: 24 * 3600, yetkiSn: 7 * 24 * 3600 };
export const DEMO = { url: "https://olvex.com.tr/test-ortami/", origin: "https://olvex.com.tr", onbellekSn: 6 * 3600 };

async function hmacHex(anahtar, metin) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(anahtar), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(metin)))].map((x) => x.toString(16).padStart(2, "0")).join("");
}
function esit(a, b) {
  if (a.length !== b.length) return false;
  let f = 0; for (let i = 0; i < a.length; i++) f |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return f === 0;
}
const rastgeleHex = (n) => { const b = new Uint8Array(n); crypto.getRandomValues(b); return [...b].map((x) => x.toString(16).padStart(2, "0")).join(""); };

export async function kodUret(anahtar, hesap, origin, simdi = Date.now()) {
  const son = Math.floor(simdi / 1000) + DOGRULAMA.kodSn;
  const rastgele = rastgeleHex(16);
  const imza = (await hmacHex(anahtar, `kod|${hesap}|${origin}|${son}|${rastgele}`)).slice(0, 40);
  return { kod: `${son}.${rastgele}.${imza}`, son };
}
const KOD = /^(\d{10})\.([a-f0-9]{32})\.([a-f0-9]{40})$/;
export async function kodGecerli(anahtar, hesap, origin, kod, simdi = Date.now()) {
  const m = KOD.exec(kod || "");
  if (!m || Number(m[1]) * 1000 <= simdi) return false;
  return esit((await hmacHex(anahtar, `kod|${hesap}|${origin}|${m[1]}|${m[2]}`)).slice(0, 40), m[3]);
}

export async function yetkiUret(anahtar, hesap, origin, kanit, kod, simdi = Date.now()) {
  const son = Math.floor(simdi / 1000) + DOGRULAMA.yetkiSn;
  const imza = (await hmacHex(anahtar, `yetki|${hesap}|${origin}|${son}|${kanit}|${kod}`)).slice(0, 40);
  return { yetki: `${son}~${kanit}~${kod}~${imza}`, son };
}
export async function yetkiCoz(anahtar, hesap, origin, yetki, simdi = Date.now()) {
  const p = String(yetki || "").split("~");
  if (p.length !== 4 || !/^\d{10}$/.test(p[0]) || !["dosya", "dns"].includes(p[1]) || !KOD.test(p[2]) || !/^[a-f0-9]{40}$/.test(p[3])) return null;
  if (Number(p[0]) * 1000 <= simdi) return null;
  const beklenen = (await hmacHex(anahtar, `yetki|${hesap}|${origin}|${p[0]}|${p[1]}|${p[2]}`)).slice(0, 40);
  return esit(beklenen, p[3]) ? { kanit: p[1], kod: p[2] } : null;
}

const kodlariAyikla = (metinler) => metinler.flatMap((m) => [...String(m).matchAll(new RegExp(`${DOGRULAMA.anahtar}=([0-9a-f.]+)`, "g"))].map((x) => x[1]));

// Kanıtı okur: dosya (aynı origin, yönlendirme izlenmez, yalnız 200) ya da DNS TXT. Bulunan kodları döner.
export async function kanitOku(origin, host, kanit, fetchFn = fetch) {
  if (kanit === "dns") {
    const r = await fetchFn(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(`${DOGRULAMA.dnsOnek}.${host}`)}&type=TXT`, { headers: { Accept: "application/dns-json" } }).catch(() => null);
    if (!r || !r.ok) return [];
    const v = await r.json().catch(() => ({}));
    return kodlariAyikla((v.Answer || []).filter((a) => a.type === 16).map((a) => String(a.data).replace(/" "/g, "")));
  }
  if (kanit !== "dosya") return [];
  const r = await fetchFn(origin + DOGRULAMA.dosyaYolu, { redirect: "manual", headers: { "User-Agent": "test-botlari-dogrulama", Accept: "text/plain" } }).catch(() => null);
  if (!r || r.status !== 200) return [];
  const metin = (await r.text().catch(() => "")).slice(0, 2048);
  return kodlariAyikla([metin]);
}

// Tek kullanım: kodu mevcut sınır tablosunda işaretler (7 gün sonra giriş temizliği siler; kod 24 saatte zaten biter).
export async function koduKullan(db, kod) {
  const ozet = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("testbotlari-kod|" + kod)))].map((x) => x.toString(16).padStart(2, "0")).join("");
  const simdi = Math.floor(Date.now() / 1000);
  const r = await db.prepare("INSERT INTO auth_rate_limits (key_hash, attempts, window_started_at, blocked_until, updated_at) VALUES (?1, 1, ?2, ?3, ?2) ON CONFLICT(key_hash) DO NOTHING")
    .bind(ozet, simdi, simdi + DOGRULAMA.kodSn).run();
  return (r?.meta?.changes ?? 0) === 1;
}

// Hedef başka bir origin'e yönlendiriyorsa test başlamaz.
export async function yonlendirmeKontrol(url, origin, fetchFn = fetch) {
  let r;
  try { r = await fetchFn(url, { redirect: "manual", method: "GET", headers: { "User-Agent": "test-botlari-kontrol" } }); }
  catch { return { tamam: true }; }
  if (r.status >= 300 && r.status < 400) {
    const yer = r.headers.get("Location");
    if (!yer) return { tamam: true };
    let hedef; try { hedef = new URL(yer, url); } catch { return { tamam: false }; }
    if (hedef.origin !== origin) return { tamam: false, hedef: hedef.origin };
  }
  return { tamam: true };
}

export const imzaAnahtari = (env) => env.BOT_TEST_GITHUB_TOKEN ? "dogrulama|" + env.BOT_TEST_GITHUB_TOKEN : null;

export function talimat(origin, kod) {
  return {
    tr: `${origin} sitesinde kök dizine ${DOGRULAMA.dosyaYolu} dosyasını ekle; içeriği yalnızca şu tek satır olsun: ${DOGRULAMA.anahtar}=${kod} — başka hiçbir dosyayı değiştirme, sonra siteyi yayınla.`,
    en: `On ${origin}, add the file ${DOGRULAMA.dosyaYolu} at the site root containing only this single line: ${DOGRULAMA.anahtar}=${kod} — change nothing else, then deploy.`
  };
}
