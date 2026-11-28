import assert from "node:assert/strict";
import test from "node:test";
import { publicInfo } from "../functions/_lib/public-info.js";
import { onRequestPost as register } from "../functions/api/auth/register.js";

const contact = { OLVEX_OPERATOR_NAME: "Örnek işletme", OLVEX_SERVICE_ADDRESS: "Yerel test adresi",
  OLVEX_CONTACT_EMAIL: "destek@example.test" };
const url = "https://olvex.com.tr/api/auth/register";
const info = (env, target = url) => publicInfo(env, new Request(target));

test("kayıt yalnızca doğru ortam, yayın anahtarı ve yayımlanabilir iletişim bilgileriyle açılır", () => {
  const preview = { OLVEX_SIGNUPS: "preview", OLVEX_ENVIRONMENT: "preview" };
  for (const host of ["olvex.com.tr", "www.olvex.com.tr", "olvex.pages.dev", "main.olvex.pages.dev"]) {
    assert.equal(info(preview, "https://" + host).registrationOpen, false);
  }
  assert.equal(info(preview, "https://test.olvex.pages.dev").registrationOpen, true);
  assert.equal(info({ OLVEX_SIGNUPS: "preview" }, "http://localhost:8080").registrationOpen, true);
  assert.equal(info({ OLVEX_SIGNUPS: "preview" }, "https://test.olvex.pages.dev").registrationOpen, false);
  assert.equal(info(contact).registrationOpen, false);
  assert.equal(info({ OLVEX_SIGNUPS: "open", ...contact }).registrationOpen, false);
  const mail = { RESEND_API_KEY: "fixture", OLVEX_FROM_EMAIL: "account@example.test" };
  assert.equal(info({ ...mail, ...contact, OLVEX_SIGNUPS: "open" }).registrationOpen, true);
  assert.equal(info({ ...mail, ...contact, OLVEX_SIGNUPS: "open" }).emailVerificationRequired, true);
  assert.equal(info({ ...mail, ...contact, OLVEX_PUBLIC_ORIGIN: "http://example.test", OLVEX_SIGNUPS: "open" }).registrationOpen, false);
  for (const field of Object.keys(contact)) {
    assert.equal(info({ ...contact, ...mail, [field]: "", OLVEX_SIGNUPS: "open" }).registrationOpen, false);
  }
});

test("kapalı kayıt isteği veritabanına yazmadan reddedilir", async () => {
  const request = new Request(url, { method: "POST", headers: { Origin: new URL(url).origin } });
  const result = await register({ request, env: { DB: {}, ...contact, OLVEX_SIGNUPS: "closed" } });
  assert.equal(result.status, 403);
});

test("e-posta kurtarma durumu güvenli bağlantı yapılandırmasıyla tutarlıdır", () => {
  const mail = { RESEND_API_KEY: "local-test", OLVEX_FROM_EMAIL: "account@example.test" };
  assert.equal(info({}).passwordResetEnabled, false);
  assert.equal(info(mail).passwordResetEnabled, true);
  assert.equal(info({ ...mail, OLVEX_PUBLIC_ORIGIN: "http://example.test" }).passwordResetEnabled, false);
});

test("önizleme e-posta bağlantıları yalnızca yapılandırılmış aynı önizleme kökenine gider", async () => {
  const env = { ...contact, RESEND_API_KEY: "fixture", OLVEX_FROM_EMAIL: "account@example.test",
    OLVEX_ENVIRONMENT: "preview", OLVEX_SIGNUPS: "open" };
  const origin = "https://test.olvex.pages.dev";
  for (const wrongOrigin of [undefined, "https://olvex.com.tr", "https://other.olvex.pages.dev"]) {
    const settings = { ...env, OLVEX_PUBLIC_ORIGIN: wrongOrigin };
    assert.equal(info(settings, origin).registrationOpen, false);
    assert.equal(info(settings, origin).passwordResetEnabled, false);
    const request = new Request(origin + "/api/auth/register", { method: "POST", headers: { Origin: origin } });
    const response = await register({ request, env: { ...settings, DB: {} } });
    assert.equal(response.status, 403);
  }
  const configured = info({ ...env, OLVEX_PUBLIC_ORIGIN: origin }, origin);
  assert.equal(configured.registrationOpen, true);
  assert.equal(configured.passwordResetEnabled, true);
  const localSignup = info({ ...env, OLVEX_SIGNUPS: "preview" }, origin);
  assert.equal(localSignup.registrationOpen, true);
  assert.equal(localSignup.emailVerificationRequired, false);
});
