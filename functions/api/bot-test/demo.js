import { json, sameOrigin, HttpError } from "../../_lib/http.js";
import { IS_AKISI, SINIR, DEMO, kimlikUret } from "../../_lib/bot-test.js";
import { bagimliliklar, sar, gh, bugunkuIsler } from "./index.js";

// Doğrulamasız "Demoyu dene": hedef sunucuda sabit (bize ait sentetik demo). Ziyaretçi adres seçemez.
// Maliyet sınırı: son 6 saatte biten ya da süren bir demo varsa yenisi başlatılmaz, onun sonucu gösterilir.
export const onRequestPost = sar(async ({ request, env }) => {
  sameOrigin(request);
  const r = await gh(env, `/actions/workflows/${IS_AKISI}/runs?per_page=50`);
  if (!r.ok) throw new HttpError(503, "Test servisi şu anda yanıt vermiyor.");
  const simdi = bagimliliklar.simdi();
  const demolar = ((await r.json()).workflow_runs || []).filter((i) => / demo$/.test(i.display_title || ""));
  const taze = demolar.find((i) => i.status !== "completed" || (i.conclusion === "success" && simdi - Date.parse(i.created_at) < DEMO.onbellekSn * 1000));
  if (taze) return json({ kimlik: /site ([a-f0-9]{12})/.exec(taze.display_title)?.[1], onbellek: true }, 200);
  const isler = await bugunkuIsler(env);
  if (isler.length >= SINIR.gunluk) throw new HttpError(429, "Bugünkü test hakkı doldu. Yarın tekrar dene.");
  const kimlik = kimlikUret();
  const g = await gh(env, `/actions/workflows/${IS_AKISI}/dispatches`, { method: "POST", body: JSON.stringify({ ref: "main", inputs: { demo: "1", kimlik, url: DEMO.url, kapsam: DEMO.origin, kanit: "demo", kod: "-", kisi: "" } }) });
  if (g.status !== 204) throw new HttpError(503, "Demo başlatılamadı. Biraz sonra tekrar dene.");
  return json({ kimlik, onbellek: false }, 202);
});
