import { isPreviewRequest } from "./http.js";

export function recoveryOrigin(env, request) {
  try {
    const url = new URL(env.OLVEX_PUBLIC_ORIGIN ?? "https://olvex.com.tr");
    if (url.protocol !== "https:" || url.username || url.password ||
        url.pathname !== "/" || url.search || url.hash) return null;
    // A token issued against a Preview database must lead back to that Preview deployment.
    if (env.OLVEX_ENVIRONMENT === "preview" &&
        (!env.OLVEX_PUBLIC_ORIGIN || !request || !isPreviewRequest(env, request) ||
         url.origin !== new URL(request.url).origin)) return null;
    return url.origin;
  } catch {
    return null;
  }
}
