import {
  clearStoredAccessToken,
  getAccessToken,
  setAccessToken,
} from "@/lib/app-params";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

export function apiUrl(path) {
  if (!path) return API_BASE_URL;
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * @param {string} path
 * @param {{ method?: string, body?: any, headers?: Record<string, string>, isFormData?: boolean }} [options]
 */
async function apiRequest(path, { method = "GET", body, headers = {}, isFormData = false } = {}) {
  const token = getAccessToken();
  /** @type {Record<string, string>} */
  const reqHeaders = { ...headers };
  if (!isFormData && !reqHeaders["Content-Type"]) {
    reqHeaders["Content-Type"] = "application/json";
  }
  if (token && !reqHeaders.Authorization) {
    reqHeaders.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(apiUrl(path), {
      method,
      credentials: "include",
      headers: reqHeaders,
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
    });
  } catch {
    /** @type {any} */
    const err = new Error(
      "Unable to reach the backend server. Ensure the backend API is running and accessible."
    );
    err.status = 0;
    throw err;
  }

  const text = await response.text();
  let data = {};
  let parsedJson = false;
  if (text) {
    try {
      data = JSON.parse(text);
      parsedJson = true;
    } catch {
      data = {};
    }
  }

  if (!response.ok) {
    const fallbackMessage =
      !parsedJson && response.status >= 500
        ? "Backend API server is unreachable or returned an invalid response."
        : `Request failed (${response.status})`;
    /** @type {any} */
    const err = new Error(data.error || data.detail || fallbackMessage);
    err.status = response.status;
    err.data = data;
    err.response = { status: response.status, data };
    throw err;
  }
  return data;
}

function createEntityClient(entityName) {
  const base = `/api/entities/${encodeURIComponent(entityName)}`;
  return {
    list: (sort, limit) => {
      const params = new URLSearchParams();
      if (sort) params.set("sort", sort);
      if (limit) params.set("limit", String(limit));
      const qs = params.toString();
      return apiRequest(`${base}${qs ? `?${qs}` : ""}`);
    },
    filter: (filterObj = {}, sort, limit) => {
      const params = new URLSearchParams();
      params.set("filter", JSON.stringify(filterObj));
      if (sort) params.set("sort", sort);
      if (limit) params.set("limit", String(limit));
      return apiRequest(`${base}?${params.toString()}`);
    },
    get: (id) => apiRequest(`${base}/${encodeURIComponent(id)}`),
    create: (payload) => apiRequest(base, { method: "POST", body: payload }),
    update: (id, payload) =>
      apiRequest(`${base}/${encodeURIComponent(id)}`, { method: "PATCH", body: payload }),
    delete: (id) => apiRequest(`${base}/${encodeURIComponent(id)}`, { method: "DELETE" }),
  };
}

export const apiClient = {
  app: {
    getPublicSettings: () => apiRequest("/api/app/public-settings"),
  },
  auth: {
    me: () => apiRequest("/api/auth/me"),
    setToken: (token) => setAccessToken(token),
    login: ({ email, password }) =>
      apiRequest("/api/auth/login", { method: "POST", body: { email, password } }),
    register: ({ email, password }) =>
      apiRequest("/api/auth/register", { method: "POST", body: { email, password } }),
    verifyOtp: ({ email, otpCode }) =>
      apiRequest("/api/auth/verify-otp", { method: "POST", body: { email, otpCode } }),
    resendOtp: (email) =>
      apiRequest("/api/auth/resend-otp", { method: "POST", body: { email } }),
    updateMe: (updates) =>
      apiRequest("/api/auth/me", { method: "PATCH", body: updates }),
    changePassword: ({ currentPassword, newPassword }) =>
      apiRequest("/api/auth/change-password", {
        method: "POST",
        body: { currentPassword, newPassword },
      }),
    resetPasswordRequest: (email) =>
      apiRequest("/api/auth/reset-password-request", { method: "POST", body: { email } }),
    resetPassword: ({ resetToken, newPassword }) =>
      apiRequest("/api/auth/reset-password", {
        method: "POST",
        body: { resetToken, newPassword },
      }),
    logout: async (redirectUrl) => {
      try {
        await apiRequest("/api/auth/logout", { method: "POST" });
      } catch {
        // Always clear local token even if server session already expired
      }
      clearStoredAccessToken();
      if (redirectUrl) {
        window.location.href = `/login?returnTo=${encodeURIComponent(redirectUrl)}`;
      }
    },
    redirectToLogin: (returnTo) => {
      let targetPath = "";
      if (returnTo) {
        try {
          const parsed = new URL(returnTo, window.location.origin);
          if (parsed.origin === window.location.origin) {
            targetPath = parsed.pathname + parsed.search;
          }
        } catch {
          targetPath = "";
        }
      }
      const target =
        targetPath && targetPath !== "/"
          ? `/login?returnTo=${encodeURIComponent(targetPath)}`
          : "/login";
      window.location.assign(target);
    },
  },
  entities: {
    Event: createEntityClient("Event"),
    Contribution: createEntityClient("Contribution"),
    Expense: createEntityClient("Expense"),
    DeletionRequest: createEntityClient("DeletionRequest"),
    User: createEntityClient("User"),
  },
  functions: {
    invoke: (name, payload) =>
      apiRequest(`/api/functions/${encodeURIComponent(name)}`, {
        method: "POST",
        body: payload,
      }),
  },
  integrations: {
    Core: {
      UploadPrivateFile: ({ file }) => {
        const formData = new FormData();
        formData.append("file", file);
        return apiRequest("/api/files/upload", {
          method: "POST",
          body: formData,
          isFormData: true,
        });
      },
      CreateFileSignedUrl: async ({ file_uri, expires_in = 3600 }) => {
        const result = await apiRequest("/api/files/signed-url", {
          method: "POST",
          body: { file_uri, expires_in },
        });
        if (result?.signed_url && result.signed_url.startsWith("/")) {
          return { ...result, signed_url: apiUrl(result.signed_url) };
        }
        return result;
      },
    },
  },
};
