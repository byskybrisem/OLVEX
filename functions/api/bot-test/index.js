import { json, sameOrigin, readJson, HttpError } from "../../_lib/http.js";
import { requireUser } from "../../_lib/session.js";
import { DEPO, IS_AKISI, SINIR, DEMO, adresDogrula, kimlikUret, kisiOzeti, sonucCoz, imzaAnahtari, yetkiCoz, kanitOku, yonlendirmeKontrol } from "../../_lib/bot-test.js";

export const bagimliliklar = { fetch: (...a) => fetch(...a), requireUser, simdi: () => Date.now() };

export function gh(env, yol, secenek = {}) {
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

export async function bugunkuIsler(env) {
  const gun = new Date().toISOString().slice(0, 10);
  const r = await gh(env, `/actions/workflows/${IS_AKISI}/runs?created=%3E%3D${gun}&per_page=100`);
  if (!r.ok) throw new HttpError(503, "Test servisi şu anda yanıt vermiyor.");
  return (await r.json()).workflow_runs || [];
}

export function sar(fn) {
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
  const govde = await readJson(request, 4096);
  const { url, origin, host, hata } = adresDogrula(govde?.url);
  if (hata) throw new HttpError(400, hata);
  // 1) Yetki: bu hesaba ve tam origin'e verilmiş, süresi geçmemiş imzalı yetki.
  const yetki = await yetkiCoz(imzaAnahtari(env), String(kullanici.id), origin, govde?.yetki, bagimliliklar.simdi());
  if (!yetki) throw new HttpError(403, "Bu test ortamının sahipliği doğrulanmadı. Önce Doğrula adımını tamamla.");
  // 2) Kanıt her çalıştırmada yeniden okunur: dosya ya da DNS kaydı hâlâ aynı kodu içermeli.
  if (!(await kanitOku(origin, host, yetki.kanit, bagimliliklar.fetch)).includes(yetki.kod)) throw new HttpError(403, "Doğrulama kodu artık sitede bulunmuyor. Yeniden doğrula.");
  // 3) Kapsam dışı yönlendirme test başlatmaz.
  if (!(await yonlendirmeKontrol(url, origin, bagimliliklar.fetch)).tamam) throw new HttpError(400, "Adres doğrulanmış alanın dışına yönlendiriyor. Test başlatılmadı.");
  // 4) Kotalar.
  const isler = await bugunkuIsler(env);
  if (isler.length >= SINIR.gunluk) throw new HttpError(429, "Bugünkü test hakkı doldu. Yarın tekrar dene.");
  if (isler.filter((i) => i.status !== "completed").length >= SINIR.ayniAnda) throw new HttpError(429, "Şu an sırada çok test var. Birkaç dakika sonra tekrar dene.");
  const kisi = await kisiOzeti("hesap|" + kullanici.id, env.BOT_TEST_GITHUB_TOKEN);
  if (isler.filter((i) => (i.display_title || "").includes(`k${kisi}`)).length >= SINIR.kisiBasi) throw new HttpError(429, `Bugün en fazla ${SINIR.kisiBasi} test yapabilirsin.`);
  const kimlik = kimlikUret();
  const r = await gh(env, `/actions/workflows/${IS_AKISI}/dispatches`, {
    method: "POST",
    body: JSON.stringify({ ref: "main", inputs: { url, kimlik, kisi: `k${kisi}`, kapsam: origin, kanit: yetki.kanit, kod: yetki.kod } })
  });
  if (r.status !== 204) throw new HttpError(503, "Test başlatılamadı. Biraz sonra tekrar dene.");
  return json({ kimlik }, 202);
});

export const onRequestGet = sar(async ({ request, env }) => {
  const kimlik = new URL(request.url).searchParams.get("kimlik") || "";
  if (!/^[a-f0-9]{12}$/.test(kimlik)) throw new HttpError(400, "Geçersiz test kimliği.");
  const r = await gh(env, `/actions/workflows/${IS_AKISI}/runs?per_page=50`);
  if (!r.ok) throw new HttpError(503, "Test servisi şu anda yanıt vermiyor.");
  const is = ((await r.json()).workflow_runs || []).find((i) => (i.display_title || "").includes(kimlik));
  // Demo sonuçları herkese açık; özel test sonuçları yalnız giriş yapmış kullanıcıya.
  if (!(is && / demo$/.test(is.display_title || ""))) await bagimliliklar.requireUser(request, env.DB);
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
