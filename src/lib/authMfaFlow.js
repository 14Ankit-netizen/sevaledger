import { apiClient, apiUrl } from "@/api/client";

export class MfaError extends Error {
  constructor(message, status, retryAfter) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
  get mustSignInAgain() {
    return this.status === 401;
  }
}

async function request(suffix, { method = "POST", body, token, headers } = {}) {
  let response;
  try {
    response = await fetch(apiUrl(`/api/auth/${suffix}`), {
      method,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new MfaError("Unable to reach the backend server.", 0, null);
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = result.error?.message || result.error || result.detail || "Something went wrong. Try again.";
    throw new MfaError(message, response.status, Number(response.headers.get("Retry-After")) || null);
  }
  return result;
}

export function mfaSession(challenge) {
  let credential = challenge.mfa_session_token;
  const call = async (suffix, body, method) => {
    const result = await request(`mfa/${suffix}`, { method, body, token: credential });
    if (result.mfa_management_token) credential = result.mfa_management_token;
    if (result.access_token) apiClient.auth.setToken(result.access_token);
    return result;
  };
  return {
    verify: (code, method, rememberDevice) =>
      call("verify", { code, method, remember_device: rememberDevice }),
    sendSignInCode: () => call("resend"),
    setupAuthenticator: () => call("totp/setup", {}),
    confirmAuthenticator: (code, rememberDevice = false) =>
      call("totp/verify", { code, remember_device: rememberDevice }),
    sendPhoneCode: (phoneNumber) => call("sms/send-code", { phone_number: phoneNumber }),
    confirmPhone: (code, rememberDevice = false) =>
      call("sms/verify", { code, remember_device: rememberDevice }),
    status: () => call("status", undefined, "GET"),
    sendProofCode: () => call("sms/send-code", { phone_number: "" }),
    removeMethod: (method, code, proofMethod) =>
      call("disable", { method, code, verification_method: proofMethod }),
    forgetDevices: (code, proofMethod) =>
      call("trusted-devices/clear", { code, method: proofMethod }),
  };
}

export function signInToManageMfa(email, password) {
  return request("login", {
    body: { email, password },
    headers: { "X-App-Mfa-Action": "manage" },
  });
}

export async function resumeMfa() {
  return null;
}

export async function loadSignInOptions() {
  const response = await fetch(apiUrl("/api/auth/login-info"), { credentials: "include" });
  if (!response.ok) throw new Error("Unable to load sign-in options");
  return response.json();
}

export async function signInWithProvider(provider, returnTo) {
  const info = await loadSignInOptions();
  if (provider === "google" && !info.auth_config?.enable_google_login) {
    throw new Error(
      "Google sign-in is not configured on this server. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env, or log in with email and password."
    );
  }
  return apiClient.auth.loginWithProvider(provider, returnTo);
}

export function finishSignIn(accessToken, returnTo) {
  if (accessToken) {
    apiClient.auth.setToken(accessToken);
  }
  if (new URLSearchParams(window.location.search).get("popup") === "1" && window.opener) {
    window.opener.postMessage({ access_token: accessToken }, window.location.origin);
    window.close();
    return;
  }
  window.location.href = returnTo;
}
