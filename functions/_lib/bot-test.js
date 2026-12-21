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
  if (!/^https?:$/.test(u.protocol)) return { hata: "Adres http ya da https ile başlamalı." };
  if (u.username || u.password) return { hata: "Adreste kullanıcı adı ya da şifre olmamalı." };
  const h = u.hostname;
  if (!h.includes(".") || OZEL.some((r) => r.test(h))) return { hata: "Herkese açık bir web adresi gerekli." };
  if (/(^|\.)olvex\.com\.tr$/i.test(h)) return { hata: "Bu sitenin kendisi test edilemez." };
  if (u.href.length > 300) return { hata: "Adres çok uzun." };
  u.hash = "";
  return { url: u.href };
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
