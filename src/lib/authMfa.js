import { apiClient } from "@/api/client";
import { signInWithProvider } from "@/lib/authMfaFlow";

export async function loginWithMfa(email, password) {
  const result = await apiClient.auth.login({ email, password });
  if (result.access_token) {
    apiClient.auth.setToken(result.access_token);
  }
  return result;
}

export function loginWithGoogle(returnTo) {
  return signInWithProvider("google", returnTo);
}
