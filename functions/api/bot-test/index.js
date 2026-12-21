import { json, sameOrigin, readJson, HttpError } from "../../_lib/http.js";
import { requireUser } from "../../_lib/session.js";
import { DEPO, IS_AKISI, SINIR, adresDogrula, kimlikUret, kisiOzeti, sonucCoz, imzaAnahtari, txtOku, txtDogrula, yonlendirmeKontrol } from "../../_lib/bot-test.js";

export const bagimliliklar = { fetch: (...a) => fetch(...a), requireUser };

function gh(env, yol, secenek = {}) {
  return bagimliliklar.fetch(`https://api.github.com/repos/${DEPO}${yol}`, {
    ...secenek,
    headers: {
      Authorization: `Bearer ${env.BOT_TEST_GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "test-botlari",
      ...(secenek.body ? { "Content-Type": "application/json" } : {})
    }
  });
}

async function bugunkuIsler(env) {
  const gun = new Date().toISOString().slice(0, 10);
  const r = await gh(env, `/actions/workflows/${IS_AKISI}/runs?created=%3E%3D${gun}&per_page=100`);
  if (!r.ok) throw new HttpError(503, "Test servisi şu anda yanıt vermiyor.");
  return (await r.json()).workflow_runs || [];
}

function sar(fn) {
  return async (context) => {
    try {
      if (!context.env.BOT_TEST_GITHUB_TOKEN || !context.env.DB) return json({ durum: "kapali", error: "Test kutusu henüz açılmadı. Bekleme listesine katılabilirsin." }, 503);
      return await fn(context);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status, e.headers);
      console.error("Test Botları:", e?.name);
      return json({ error: "İşlem tamamlanamadı. Biraz sonra tekrar dene." }, 500);
    }
  };
}

export const onRequestPost = sar(async ({ request, env }) => {
  sameOrigin(request);
  const kullanici = await bagimliliklar.requireUser(request, env.DB);
  const govde = await readJson(request, 2048);
  const { url, origin, host, hata } = adresDogrula(govde?.url);
  if (hata) throw new HttpError(400, hata);
  // 1) Sahiplik: her çalıştırmada DNS'teki TXT kaydı yeniden okunur ve bu hesap + tam origin için doğrulanır.
  const belirtec = await txtDogrula(imzaAnahtari(env), String(kullanici.id), origin, await txtOku(host, bagimliliklar.fetch));
  if (!belirtec) throw new HttpError(403, "Bu test ortamının sahipliği doğrulanmadı. Önce DNS kaydını ekle.", { "X-Test-Botlari": "dogrulanmadi" });
  // 2) Kapsam dışı yönlendirme test başlatmaz.
  const yon = await yonlendirmeKontrol(url, origin, bagimliliklar.fetch);
  if (!yon.tamam) throw new HttpError(400, "Adres doğrulanmış alanın dışına yönlendiriyor. Test başlatılmadı.");
  // 3) Kotalar.
  const isler = await bugunkuIsler(env);
  if (isler.length >= SINIR.gunluk) throw new HttpError(429, "Bugünkü ücretsiz test hakkı doldu. Yarın tekrar dene.");
  if (isler.filter((i) => i.status !== "completed").length >= SINIR.ayniAnda) throw new HttpError(429, "Şu an sırada çok test var. Birkaç dakika sonra tekrar dene.");
  const kisi = await kisiOzeti("hesap|" + kullanici.id, env.BOT_TEST_GITHUB_TOKEN);
  if (isler.filter((i) => (i.display_title || "").includes(`k${kisi}`)).length >= SINIR.kisiBasi) throw new HttpError(429, `Bugün en fazla ${SINIR.kisiBasi} test yapabilirsin.`);
  const kimlik = kimlikUret();
  const r = await gh(env, `/actions/workflows/${IS_AKISI}/dispatches`, {
    method: "POST",
    body: JSON.stringify({ ref: "main", inputs: { url, kimlik, kisi: `k${kisi}`, kapsam: origin, belirtec } })
  });
  if (r.status !== 204) throw new HttpError(503, "Test başlatılamadı. Biraz sonra tekrar dene.");
  return json({ kimlik }, 202);
});

export const onRequestGet = sar(async ({ request, env }) => {
  await bagimliliklar.requireUser(request, env.DB);
  const kimlik = new URL(request.url).searchParams.get("kimlik") || "";
  if (!/^[a-f0-9]{12}$/.test(kimlik)) throw new HttpError(400, "Geçersiz test kimliği.");
  const r = await gh(env, `/actions/workflows/${IS_AKISI}/runs?per_page=50`);
  if (!r.ok) throw new HttpError(503, "Test servisi şu anda yanıt vermiyor.");
  const is = ((await r.json()).workflow_runs || []).find((i) => (i.display_title || "").includes(kimlik));
  if (!is) return json({ durum: "sirada" });
  if (is.status !== "completed") return json({ durum: is.status === "in_progress" ? "calisiyor" : "sirada" });
  if (is.conclusion !== "success") return json({ durum: "hata", error: "Test tamamlanamadı. Adres açılmamış olabilir." });
  const isler = await gh(env, `/actions/runs/${is.id}/jobs`);
  const isId = (await isler.json()).jobs?.[0]?.id;
  if (!isId) return json({ durum: "hata", error: "Sonuç bulunamadı." });
  const kayit = await gh(env, `/actions/jobs/${isId}/logs`);
  const sonuc = sonucCoz(kayit.ok ? await kayit.text() : "");
  if (!sonuc) return json({ durum: "hata", error: "Sonuç okunamadı." });
  return json({ durum: "bitti", sonuc }, 200, { "Cache-Control": "private, max-age=600" });
});
