{
  const $ = (id) => document.getElementById(id);
  const tr = () => document.documentElement.lang !== "en";
  const dil = (d) => {
    document.documentElement.lang = d;
    $("tr").classList.toggle("aktif", d === "tr");
    $("en").classList.toggle("aktif", d === "en");
  };
  $("tr").addEventListener("click", () => dil("tr"));
  $("en").addEventListener("click", () => dil("en"));
  if ((navigator.language || "").slice(0, 2) !== "tr") dil("en");

  const durum = $("test-durum"), sonucKutu = $("test-sonuc"), form = $("test-formu");
  const dugme = form.querySelector("button");
  const yaz = (metinTr, metinEn) => { durum.hidden = false; durum.textContent = tr() ? metinTr : metinEn; };
  const el = (etiket, sinif, metin) => { const e = document.createElement(etiket); if (sinif) e.className = sinif; if (metin != null) e.textContent = metin; return e; };
  const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
  const BOT = { aceleci: "Aceleci", okumayan: "Okumayan", merakli: "Meraklı", sabirsiz: "Sabırsız", rastgele: "Rastgele" };

  function goster(s) {
    sonucKutu.replaceChildren();
    sonucKutu.hidden = false;
    if (!s.tamam) { yaz(s.ozet || "Test tamamlanamadı.", "The test could not finish."); return; }
    durum.hidden = true;
    const ust = el("div", "kart");
    ust.append(el("h3", null, tr() ? "Test sonucu" : "Test result"), el("p", "kucuk", s.url), el("p", null, s.ozet));
    const botlar = el("p", "kucuk", s.botlar.map((b) => `${BOT[b.tarz] || b.tarz}: ${b.adim} ${tr() ? "adım" : "steps"}${b.cikti != null ? (tr() ? `, ${b.cikti} sn'de bıraktı` : `, quit at ${b.cikti}s`) : ""}${b.tuval ? (tr() ? `, tuvale ${b.tuval.dokunus} dokunuş` : `, ${b.tuval.dokunus} canvas taps`) : ""}`).join(" · "));
    ust.append(botlar);
    sonucKutu.append(ust);
    const kareler = new Map((s.kareler || []).map((k) => [k.ad, k.veri]));
    for (const b of s.bulgular) {
      const kart = el("div", "kart bulgu-kart");
      const metin = el("div");
      metin.append(el("h3", null, b.baslik + (b.etiket ? ` “${b.etiket}”` : "")), el("p", null, b.ayrinti), el("p", "kucuk", tr() ? `${b.bot} botta görüldü. Öneri: ${b.oneri}` : `Seen by ${b.bot} bots. Fix: ${b.oneri}`));
      kart.append(metin);
      const v = b.kare && kareler.get(b.kare);
      if (v && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v)) { const img = el("img"); img.src = v; img.alt = ""; kart.append(img); }
      sonucKutu.append(kart);
    }
    if (!s.bulgular.length) sonucKutu.append(el("p", null, tr() ? "Botlar ciddi bir sorun bulmadı." : "The bots found no serious issue."));
    if (s.supheliSayisi) sonucKutu.append(el("p", "kucuk", tr() ? `Ayrıca tek botun gördüğü ${s.supheliSayisi} doğrulanmamış bulgu var.` : `${s.supheliSayisi} more unconfirmed findings were seen by a single bot.`));
  }

  async function izle(kimlik) {
    const basla = Date.now();
    while (Date.now() - basla < 12 * 60_000) {
      await bekle(6000);
      const r = await fetch(`/api/bot-test?kimlik=${kimlik}`, { credentials: "same-origin", headers: { Accept: "application/json" } }).catch(() => null);
      const v = r ? await r.json().catch(() => ({})) : {};
      if (v.durum === "bitti") return goster(v.sonuc);
      if (v.durum === "hata" || (r && !r.ok)) return yaz(v.error || "Test tamamlanamadı.", "The test could not finish.");
      const dk = Math.floor((Date.now() - basla) / 60000);
      if (v.durum === "calisiyor") yaz(`5 bot uygulamanı oynuyor… (${dk} dk, genelde 4-5 dakika sürer)`, `5 bots are playing your app… (${dk} min, usually 4-5 minutes)`);
      else yaz(`Sırada, botlar hazırlanıyor… (${dk} dk)`, `Queued, bots are getting ready… (${dk} min)`);
    }
    yaz("Test beklenenden uzun sürdü. Biraz sonra tekrar dene.", "The test took too long. Try again later.");
  }

  const dogrulamaKutu = $("dogrulama");
  const postJson = (yol, govde) => fetch(yol, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(govde) });
  const YETKI = "testbotlari-yetki";
  const yetkiOku = (origin) => { try { return JSON.parse(localStorage.getItem(YETKI) || "{}")[origin] || null; } catch { return null; } };
  const yetkiYaz = (origin, yetki) => { try { const v = JSON.parse(localStorage.getItem(YETKI) || "{}"); if (yetki) v[origin] = yetki; else delete v[origin]; localStorage.setItem(YETKI, JSON.stringify(v)); } catch {} };
  const originOf = (url) => { try { return new URL(url).origin; } catch { return null; } };

  const kopyaSatiri = (etiket, deger) => {
    const p = el("p");
    const kopya = el("button", "kopya", tr() ? "Kopyala" : "Copy");
    kopya.type = "button";
    kopya.addEventListener("click", () => navigator.clipboard?.writeText(deger).then(() => { kopya.textContent = tr() ? "Kopyalandı" : "Copied"; }, () => {}));
    p.append(el("b", null, etiket + " "), el("code", null, deger), " ", kopya);
    return p;
  };
  function girisIste() {
    durum.hidden = false;
    durum.replaceChildren(el("span", null, tr() ? "Kendi ortamını test etmek için önce giriş yap. " : "Sign in first to test your own environment. "));
    const a = el("a", null, tr() ? "Giriş yap" : "Sign in"); a.href = "/login.html";
    durum.append(a);
  }

  // Adım 1: kod al; Adım 2: Doğrula.
  async function dogrulamaGoster(url) {
    const r = await postJson("/api/bot-test/dogrulama", { url });
    const v = await r.json().catch(() => ({}));
    if (r.status === 401) return girisIste();
    if (r.status === 503 && v.durum === "kapali") { durum.hidden = true; $("yakinda").hidden = false; return; }
    if (!r.ok) return yaz(v.error || "Doğrulama kodu alınamadı.", "Could not get a verification code.");
    durum.hidden = true;
    let yontem = "dosya";
    const ciz = () => {
      dogrulamaKutu.replaceChildren();
      dogrulamaKutu.hidden = false;
      dogrulamaKutu.append(el("h3", null, tr() ? "1. Sahipliği göster" : "1. Prove ownership"));
      const sekme = el("p", "sekmeler");
      for (const [ad, trAd, enAd] of [["dosya", "Dosya (önerilen)", "File (recommended)"], ["dns", "DNS kaydı", "DNS record"]]) {
        const b = el("button", ad === yontem ? "kopya aktif" : "kopya", tr() ? trAd : enAd);
        b.type = "button"; b.addEventListener("click", () => { yontem = ad; ciz(); });
        sekme.append(b, " ");
      }
      dogrulamaKutu.append(sekme);
      if (yontem === "dosya") {
        dogrulamaKutu.append(
          el("p", null, tr() ? "Codex ya da Claude'a şu tek satırı yapıştır:" : "Paste this one line into Codex or Claude:"),
          kopyaSatiri(tr() ? "Talimat:" : "Instruction:", tr() ? v.dosya.talimat.tr : v.dosya.talimat.en),
          el("p", "kucuk", tr() ? `Ya da kendin ekle: ${v.dosya.tamAdres} adresinde yalnız şu satır olsun:` : `Or add it yourself: ${v.dosya.tamAdres} must contain only this line:`),
          kopyaSatiri(tr() ? "İçerik:" : "Content:", v.dosya.icerik));
      } else {
        dogrulamaKutu.append(
          el("p", null, tr() ? "Alan adının DNS ayarlarına şu TXT kaydını ekle:" : "Add this TXT record in your domain's DNS:"),
          kopyaSatiri(tr() ? "Ad:" : "Name:", v.dns.kayitAdi),
          kopyaSatiri(tr() ? "Değer:" : "Value:", v.dns.deger));
      }
      dogrulamaKutu.append(el("p", "kucuk", tr()
        ? `Kod yalnız senin hesabın ve ${v.origin} için geçerli, bir kez kullanılır ve 24 saatte biter.`
        : `The code works only for your account and ${v.origin}, can be used once and expires in 24 hours.`));
      dogrulamaKutu.append(el("h3", null, tr() ? "2. Doğrula" : "2. Verify"));
      const dogrula = el("button", "dugme", tr() ? "Doğrula" : "Verify");
      dogrula.type = "button";
      const sonuc = el("p", "kucuk");
      dogrula.addEventListener("click", async () => {
        dogrula.disabled = true;
        sonuc.textContent = tr() ? "Kontrol ediliyor…" : "Checking…";
        const d = await postJson("/api/bot-test/dogrula", { url, yontem }).catch(() => null);
        const dv = d ? await d.json().catch(() => ({})) : {};
        dogrula.disabled = false;
        if (!d || !d.ok) { sonuc.textContent = dv.error || (tr() ? "Doğrulanamadı." : "Not verified."); return; }
        yetkiYaz(dv.origin, dv.yetki);
        dogrulamaKutu.replaceChildren(el("p", null, tr() ? `Doğrulandı. ${dv.origin} için 7 gün test başlatabilirsin. Dosyayı ya da kaydı yerinde bırak; her testte yeniden bakılır.` : `Verified. You can test ${dv.origin} for 7 days. Keep the file or record in place; it is checked on every run.`));
        const basla = el("button", "dugme", tr() ? "3. Testi başlat" : "3. Start the test");
        basla.type = "button"; basla.addEventListener("click", () => form.requestSubmit());
        dogrulamaKutu.append(basla);
      });
      dogrulamaKutu.append(dogrula, sonuc);
    };
    ciz();
  }

  async function baslat(yol, govde) {
    dugme.disabled = true; $("demo-dugme").disabled = true;
    sonucKutu.hidden = true;
    yaz("Test başlatılıyor…", "Starting the test…");
    try {
      const r = await postJson(yol, govde);
      const v = await r.json().catch(() => ({}));
      if (r.status === 503 && v.durum === "kapali") { durum.hidden = true; $("yakinda").hidden = false; return; }
      if (r.status === 401) return girisIste();
      if (r.status === 403 && govde.url) { yetkiYaz(originOf(govde.url), null); return await dogrulamaGoster(govde.url); }
      if (!r.ok) return yaz(v.error || "Test başlatılamadı.", "Could not start the test.");
      dogrulamaKutu.hidden = true;
      await izle(v.kimlik);
    } catch {
      yaz("Bağlantı sorunu oldu. Tekrar dene.", "Connection problem. Try again.");
    } finally { dugme.disabled = false; $("demo-dugme").disabled = false; }
  }

  $("demo-dugme").addEventListener("click", () => baslat("/api/bot-test/demo", {}));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const url = form.querySelector("input").value.trim();
    const yetki = yetkiOku(originOf(url));
    if (!yetki) { durum.hidden = true; return dogrulamaGoster(url); }
    baslat("/api/bot-test", { url, yetki });
  });
}
