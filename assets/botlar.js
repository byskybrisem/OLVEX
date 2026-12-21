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
      const r = await fetch(`/api/bot-test?kimlik=${kimlik}`, { headers: { Accept: "application/json" } }).catch(() => null);
      const v = r ? await r.json().catch(() => ({})) : {};
      if (v.durum === "bitti") return goster(v.sonuc);
      if (v.durum === "hata" || (r && !r.ok)) return yaz(v.error || "Test tamamlanamadı.", "The test could not finish.");
      const dk = Math.floor((Date.now() - basla) / 60000);
      if (v.durum === "calisiyor") yaz(`5 bot uygulamanı oynuyor… (${dk} dk, genelde 4-5 dakika sürer)`, `5 bots are playing your app… (${dk} min, usually 4-5 minutes)`);
      else yaz(`Sırada, botlar hazırlanıyor… (${dk} dk)`, `Queued, bots are getting ready… (${dk} min)`);
    }
    yaz("Test beklenenden uzun sürdü. Biraz sonra tekrar dene.", "The test took too long. Try again later.");
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const url = form.querySelector("input").value.trim();
    dugme.disabled = true;
    sonucKutu.hidden = true;
    yaz("Test başlatılıyor…", "Starting the test…");
    try {
      const r = await fetch("/api/bot-test", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ url }) });
      const v = await r.json().catch(() => ({}));
      if (r.status === 503 && v.durum === "kapali") { durum.hidden = true; $("yakinda").hidden = false; return; }
      if (!r.ok) return yaz(v.error || "Test başlatılamadı.", "Could not start the test.");
      await izle(v.kimlik);
    } catch {
      yaz("Bağlantı sorunu oldu. Tekrar dene.", "Connection problem. Try again.");
    } finally { dugme.disabled = false; }
  });
}
