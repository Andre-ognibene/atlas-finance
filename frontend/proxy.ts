import { NextResponse, type NextRequest } from "next/server";
import { apiFetch } from "@/services/api";

export async function proxy(request: NextRequest) {
  const token = request.cookies.get("atlas_access_token")?.value;
  const login = NextResponse.redirect(
    new URL("/login", process.env.APP_ORIGIN || request.url),
  );
  if (!token) return login;
  const result = await apiFetch("/auth/me", {
    headers: { Authorization: "Bearer " + token },
    signal: AbortSignal.timeout(5000),
  }).catch(() => null);
  if (result?.status === 401 || result?.status === 403) {
    login.cookies.delete("atlas_access_token");
    return login;
  }
  // Se a API estiver indisponível, a página exibe o erro sem invalidar a sessão.
  return NextResponse.next();
}
export const config = {
  matcher: [
    "/dashboard/:path*",
    "/reports/:path*",
    "/accounts/:path*",
    "/categories/:path*",
    "/transactions/:path*",
  ],
};
