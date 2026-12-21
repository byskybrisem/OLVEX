import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

// Ana sayfa artık Test Botları tanıtım sayfası (21 Aralık 2026, Eren'in kararı).
// Eski OLVEX ana sayfasının tarayıcı kontrolleri docs/eski-landing-test.mjs.txt içinde saklanıyor.
export const widths = [320, 360, 375, 390, 430, 768, 1024, 1440, 1920];

async function checkWidth(page, width) {
  const bounds = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth
  }));
  assert.equal(bounds.viewport, width, "Mobile viewport metadata");
  assert.ok(bounds.document <= width, JSON.stringify({ width, ...bounds }));
}

async function snapshot(page, directory, filename) {
  if (!directory) return;
  await mkdir(directory, { recursive: true });
  await page.screenshot({ path: join(directory, filename), animations: "disabled" });
}

const legal = ["/contact.html", "/privacy.html", "/terms.html", "/pre-information.html",
  "/distance-service-agreement.html", "/subscription-terms.html", "/cookies.html", "/login.html"];

async function checkStaticPage(page, url) {
  await page.goto(url);
  await page.getByRole("heading", { level: 1 }).waitFor();
  const waitlist = page.locator("#bekleme-listesi");
  assert.match(await waitlist.getAttribute("href"), /^mailto:deneme5dy@gmail\.com\?/);
  const hrefs = await page.locator("nav.yasal a").evaluateAll(links => links.map(link => link.getAttribute("href")));
  assert.deepEqual(hrefs, legal);
}

export async function landingChecks({ safeContext, url, snapshots }) {
  const errors = [];
  const desktop = await safeContext({ viewport: { width: 1440, height: 900 } });
  try {
    const page = await desktop.newPage();
    page.on("pageerror", error => errors.push(error.message));
    // Kaynak hataları aşağıda adresleriyle sayılır; konsoldaki genel "Failed to load resource" satırı tekrar sayılmaz.
    page.on("console", message => { if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) errors.push(message.text()); });
    page.on("response", response => {
      // Anahtar tanımlı değilken /api/bot-test bilerek 503 (kapalı) döner.
      if (response.status() >= 400 && !(response.status() === 503 && new URL(response.url()).pathname.startsWith("/api/bot-test"))) errors.push(response.status() + " " + response.url());
    });
    await checkStaticPage(page, url);
    // İlk ziyaretçi çerez tercihlerini görür ve karar diğer sayfalara taşınır.
    const cookieBanner = page.locator("#site-cookie-banner");
    await cookieBanner.waitFor({ state: "visible" });
    await cookieBanner.getByRole("button", { name: "Tümünü reddet" }).click();
    await cookieBanner.waitFor({ state: "hidden" });
    await page.goto(`${url}/login.html`);
    assert.equal(await page.locator("#site-cookie-banner").isVisible(), false,
      "The preference decision must carry across public pages");
    await page.goto(url);
    assert.equal(await page.locator("#site-cookie-banner").isVisible(), false);
    // Yasal sayfalar ve OLVEX girişi hâlâ açılıyor.
    for (const path of legal) {
      const response = await desktop.request.get(new URL(path, url).href);
      assert.equal(response.status(), 200, path);
    }
    // Kendi sentetik demomuz aynı origin'de, arama motorlarına kapalı.
    const ortami = await desktop.request.get(new URL("/test-ortami/", url).href);
    assert.equal(ortami.status(), 200);
    assert.match(await ortami.text(), /noindex/);
    await page.locator("#demo-dugme").click();
    await page.locator("#yakinda").or(page.locator("#test-durum")).first().waitFor();
    // Dil düğmesi ve form (henüz yayında değil uyarısı).
    await page.locator("#en").click();
    assert.equal(await page.evaluate(() => document.documentElement.lang), "en");
    await page.locator("#tr").click();
    await page.locator("#test-formu input").fill("https://ornek.lovable.app");
    await page.locator("#test-formu button").click();
    // Anahtar tanımlı değilken kutu "yakında" der; tanımlıyken test başlatılır.
    await page.locator("#yakinda").or(page.locator("#test-durum")).first().waitFor();
    await snapshot(page, snapshots, "landing-desktop.png");
    for (const width of widths) {
      await page.setViewportSize({ width, height: 850 });
      await checkWidth(page, width);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await snapshot(page, snapshots, "landing-mobile.png");
  } finally { await desktop.close(); }

  const noJS = await safeContext({ javaScriptEnabled: false, viewport: { width: 320, height: 700 } });
  try {
    const page = await noJS.newPage();
    await checkStaticPage(page, url);
    await checkWidth(page, 320);
  } finally { await noJS.close(); }

  assert.deepEqual(errors, []);
}
