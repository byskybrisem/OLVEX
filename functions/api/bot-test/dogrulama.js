import { json, sameOrigin, readJson, HttpError } from "../../_lib/http.js";
import { adresDogrula, dogrulamaUret, imzaAnahtari, DOGRULAMA } from "../../_lib/bot-test.js";
import { bagimliliklar } from "./index.js";

// Giriş yapmış hesaba, hedefin tam origin'i için süreli ve rastgele bir DNS TXT belirteci verir. Hiçbir şey saklanmaz.
export async function onRequestPost({ request, env }) {
  try {
    if (!env.BOT_TEST_GITHUB_TOKEN || !env.DB) return json({ durum: "kapali", error: "Test kutusu henüz açılmadı." }, 503);
    sameOrigin(request);
    const kullanici = await bagimliliklar.requireUser(request, env.DB);
    const { origin, host, hata } = adresDogrula((await readJson(request, 2048))?.url);
    if (hata) throw new HttpError(400, hata);
    const { belirtec, son } = await dogrulamaUret(imzaAnahtari(env), String(kullanici.id), origin);
    return json({ origin, kayitAdi: `${DOGRULAMA.onek}.${host}`, kayitTuru: "TXT", deger: `${DOGRULAMA.anahtar}=${belirtec}`, sonGecerlilik: new Date(son * 1000).toISOString() });
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status, e.headers);
    return json({ error: "İşlem tamamlanamadı." }, 500);
  }
}
