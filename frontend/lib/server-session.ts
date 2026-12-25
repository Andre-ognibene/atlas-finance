import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { apiFetch } from "@/services/api";

export class ApiUnavailableError extends Error {
  constructor() {
    super("Service unavailable");
    this.name = "ApiUnavailableError";
  }
}

export async function requireAccessToken(): Promise<string> {
  const token = (await cookies()).get("atlas_access_token")?.value;

  if (!token) {
    redirect("/login");
  }

  return token;
}

// Chamadas feitas no servidor (Server Components). Sessão inválida
// redireciona para o login; falha de rede lança ApiUnavailableError.
export async function serverGet<T>(
  path: string,
  token: string
): Promise<T> {
  const response = await apiFetch(path, {
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => null);

  if (response?.status === 401 || response?.status === 403) {
    redirect("/login");
  }

  if (!response?.ok) {
    throw new ApiUnavailableError();
  }

  return (await response.json()) as T;
}
