import { apiClient } from "@/api/client";

export async function loginWithMfa(email, password) {
  const result = await apiClient.auth.login({ email, password });
  if (result.access_token) {
    apiClient.auth.setToken(result.access_token);
  }
  return result;
}
