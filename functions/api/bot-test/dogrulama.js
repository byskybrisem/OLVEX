import { json, sameOrigin, readJson, HttpError } from "../../_lib/http.js";
import { adresDogrula, kodUret, imzaAnahtari, talimat, DOGRULAMA } from "../../_lib/bot-test.js";
import { bagimliliklar, sar } from "./index.js";

// Adım 1: giriş yapmış hesaba, hedefin tam origin'i için 24 saat geçerli, rastgele ve tek kullanımlık kod.
export const onRequestPost = sar(async ({ request, env }) => {
  sameOrigin(request);
  const kullanici = await bagimliliklar.requireUser(request, env.DB);
  const { origin, host, hata } = adresDogrula((await readJson(request, 2048))?.url);
  if (hata) throw new HttpError(400, hata);
  const { kod, son } = await kodUret(imzaAnahtari(env), String(kullanici.id), origin, bagimliliklar.simdi());
  return json({
    origin, sonGecerlilik: new Date(son * 1000).toISOString(),
    dosya: { yol: DOGRULAMA.dosyaYolu, tamAdres: origin + DOGRULAMA.dosyaYolu, icerik: `${DOGRULAMA.anahtar}=${kod}`, talimat: talimat(origin, kod) },
    dns: { kayitAdi: `${DOGRULAMA.dnsOnek}.${host}`, kayitTuru: "TXT", deger: `${DOGRULAMA.anahtar}=${kod}` }
  });
});
