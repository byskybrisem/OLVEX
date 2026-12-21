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
  if (!h.includes(".") || OZEL.some((r) => r.test(h))) return { hata: "Herkese açık bir web adresi gerekli." };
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

// --- Sahiplik doğrulaması (veritabanı yok, imzalı ve süreli) ---
// Kullanıcı hedef alan adına şu TXT kaydını ekler:  _testbotlari.<alan>  "testbotlari=<belirteç>"
// Belirteç = son geçerlilik . rastgele . HMAC(hesap | tam origin | son geçerlilik | rastgele). Hesaba ve origin'e bağlıdır.
export const DOGRULAMA = { onek: "_testbotlari", anahtar: "testbotlari", sureSn: 7 * 24 * 3600 };

async function hmacHex(anahtar, metin) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(anahtar), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(metin)))].map((x) => x.toString(16).padStart(2, "0")).join("");
}
const imzaMetni = (hesap, origin, son, rastgele) => `testbotlari-v1|${hesap}|${origin}|${son}|${rastgele}`;

export async function dogrulamaUret(anahtar, hesap, origin, simdi = Date.now()) {
  const son = Math.floor(simdi / 1000) + DOGRULAMA.sureSn;
  const b = new Uint8Array(16); crypto.getRandomValues(b);
  const rastgele = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  const imza = (await hmacHex(anahtar, imzaMetni(hesap, origin, son, rastgele))).slice(0, 40);
  return { belirtec: `${son}.${rastgele}.${imza}`, son };
}

function esit(a, b) {
  if (a.length !== b.length) return false;
  let f = 0; for (let i = 0; i < a.length; i++) f |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return f === 0;
}

export async function belirtecGecerli(anahtar, hesap, origin, belirtec, simdi = Date.now()) {
  const m = /^(\d{10})\.([a-f0-9]{32})\.([a-f0-9]{40})$/.exec(belirtec || "");
  if (!m) return false;
  if (Number(m[1]) * 1000 <= simdi) return false;
  return esit((await hmacHex(anahtar, imzaMetni(hesap, origin, m[1], m[2]))).slice(0, 40), m[3]);
}

// TXT değerlerinden bu hesap ve origin için geçerli bir belirteç arar; bulursa belirteci döner.
export async function txtDogrula(anahtar, hesap, origin, degerler, simdi = Date.now()) {
  for (const d of degerler) {
    const m = new RegExp(`^${DOGRULAMA.anahtar}=(\\S+)$`).exec(String(d).replace(/^"|"$/g, "").trim());
    if (m && await belirtecGecerli(anahtar, hesap, origin, m[1], simdi)) return m[1];
  }
  return null;
}

// DNS-over-HTTPS ile TXT kayıtlarını okur.
export async function txtOku(host, fetchFn = fetch) {
  const r = await fetchFn(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(`${DOGRULAMA.onek}.${host}`)}&type=TXT`, { headers: { Accept: "application/dns-json" } });
  if (!r.ok) return [];
  const v = await r.json();
  return (v.Answer || []).filter((a) => a.type === 16).map((a) => String(a.data).replace(/" "/g, "").replace(/^"|"$/g, ""));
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
