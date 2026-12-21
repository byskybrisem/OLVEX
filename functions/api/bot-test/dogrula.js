import { json, sameOrigin, readJson, HttpError } from "../../_lib/http.js";
import { adresDogrula, kanitOku, kodGecerli, koduKullan, yetkiUret, imzaAnahtari } from "../../_lib/bot-test.js";
import { bagimliliklar, sar } from "./index.js";

// Adım 2 (Doğrula): sunucu dosyayı ya da DNS kaydını kendisi okur; kod bu hesap + origin için geçerliyse
// tek kullanım olarak işaretler ve 7 günlük yetki verir.
export const onRequestPost = sar(async ({ request, env }) => {
  sameOrigin(request);
  const kullanici = await bagimliliklar.requireUser(request, env.DB);
  const govde = await readJson(request, 2048);
  const { origin, host, hata } = adresDogrula(govde?.url);
  if (hata) throw new HttpError(400, hata);
  const kanit = govde?.yontem === "dns" ? "dns" : "dosya";
  const anahtar = imzaAnahtari(env), hesap = String(kullanici.id), simdi = bagimliliklar.simdi();
  let kod = null;
  for (const k of await kanitOku(origin, host, kanit, bagimliliklar.fetch)) if (await kodGecerli(anahtar, hesap, origin, k, simdi)) { kod = k; break; }
  if (!kod) throw new HttpError(403, kanit === "dns" ? "DNS kaydında bu hesap ve adres için geçerli kod bulunamadı." : "Doğrulama dosyasında bu hesap ve adres için geçerli kod bulunamadı.");
  if (!(await koduKullan(env.DB, kod))) throw new HttpError(409, "Bu kod daha önce kullanıldı. Yeni kod al.");
  const { yetki, son } = await yetkiUret(anahtar, hesap, origin, kanit, kod, simdi);
  return json({ origin, yetki, sonGecerlilik: new Date(son * 1000).toISOString() });
});
