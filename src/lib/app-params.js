const TOKEN_KEY = "sevaledger_access_token";
const isNode = typeof window === "undefined";

export function getAccessToken() {
  if (isNode) return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY) || null;
  } catch {
    return null;
  }
}

export function setAccessToken(token) {
  if (isNode) return;
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Storage unavailable
  }
}

export function clearStoredAccessToken() {
  if (isNode) return;
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem("base44_access_token");
    window.localStorage.removeItem("token");
  } catch {
    // Storage unavailable
  }
}

export const appParams = {
  appName: import.meta.env.VITE_APP_NAME || "SevaLedger",
  get token() {
    return getAccessToken();
  },
};
