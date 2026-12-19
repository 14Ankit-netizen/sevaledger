const APP_HOME = "/dashboard";
const AUTH_ROUTES = new Set(["/", "/login", "/register", "/forgot-password", "/reset-password"]);

export function safeReturnTo() {
  const raw = new URLSearchParams(window.location.search).get("returnTo");
  if (!raw) return APP_HOME;
  try {
    const url = new URL(raw, window.location.origin);
    if (url.origin !== window.location.origin) return APP_HOME;
    for (const p of [
      "access_token",
      "clear_access_token",
      "app_id",
      "app_base_url",
      "functions_version",
      "from_url",
    ]) {
      url.searchParams.delete(p);
    }
    const path = url.pathname + url.search;
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return APP_HOME;
    if (AUTH_ROUTES.has(url.pathname)) return APP_HOME;
    return path;
  } catch {
    return APP_HOME;
  }
}
