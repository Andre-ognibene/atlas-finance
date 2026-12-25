import { NextResponse, type NextRequest } from "next/server";
import { apiFetch } from "@/services/api";

export async function proxy(request: NextRequest) {
  const token = request.cookies.get("atlas_access_token")?.value;
  // Verificação otimista. A API autentica cada consulta antes de enviar dados.
  // Consultar /auth/me em cada prefetch multiplicaria o trabalho do banco.
  if (request.nextUrl.pathname !== "/login") {
    if (token) return NextResponse.next();
    return NextResponse.redirect(
      new URL("/login", process.env.APP_ORIGIN || request.url),
    );
  }

  const result = NextResponse.next();
  if (!token) return result;
  // Ao voltar ao login, limpe apenas sessões que a API de fato rejeitou.
  const profile = await apiFetch("/auth/me", {
    headers: { Authorization: "Bearer " + token },
    signal: AbortSignal.timeout(5000),
  }).catch(() => null);
  if (profile?.status === 401 || profile?.status === 403) {
    result.cookies.delete("atlas_access_token");
  }
  return result;
}

export const config = {
  matcher: [
    "/login",
    "/dashboard/:path*",
    "/reports/:path*",
    "/atlas/:path*",
    "/accounts/:path*",
    "/categories/:path*",
    "/transactions/:path*",
  ],
};
