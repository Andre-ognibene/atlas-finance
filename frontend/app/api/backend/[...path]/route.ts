import { cookies } from "next/headers";
import { NextResponse } from "next/server";

// Proxy autenticado: o navegador chama /api/backend/... e este handler
// anexa o token do cookie HttpOnly. O token nunca vai para o JavaScript do cliente.

const ALLOWED_RESOURCES = new Set([
  "accounts",
  "categories",
  "transactions",
  "dashboard",
  "atlas",
]);

const MUTATING_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

type RouteContext = { params: Promise<{ path: string[] }> };

function errorResponse(detail: string, status: number) {
  return NextResponse.json(
    { detail },
    { status, headers: { "Cache-Control": "no-store" } }
  );
}

async function proxy(request: Request, context: RouteContext) {
  const baseUrl = process.env.API_BASE_URL;

  if (!baseUrl) {
    return errorResponse("API_BASE_URL is not configured", 503);
  }

  if (
    MUTATING_METHODS.has(request.method) &&
    request.headers.get("origin") !== process.env.APP_ORIGIN
  ) {
    return errorResponse("Invalid origin", 403);
  }

  const { path } = await context.params;

  if (path.length === 0 || !ALLOWED_RESOURCES.has(path[0])) {
    return errorResponse("Not found", 404);
  }

  const token = (await cookies()).get("atlas_access_token")?.value;

  if (!token) {
    return errorResponse("Not authenticated", 401);
  }

  const search = new URL(request.url).search;
  const target = `${baseUrl}/${path.map(encodeURIComponent).join("/")}${search}`;

  const hasBody = MUTATING_METHODS.has(request.method);
  const body = hasBody ? await request.text() : undefined;

  let upstream: Response;

  try {
    upstream = await fetch(target, {
      method: request.method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body || undefined,
      cache: "no-store",
    });
  } catch {
    return errorResponse("Unable to connect to the server", 503);
  }

  if (upstream.status === 204) {
    return new NextResponse(null, {
      status: 204,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const text = await upstream.text();

  return new NextResponse(text, {
    status: upstream.status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

export { proxy as GET, proxy as POST, proxy as PATCH, proxy as DELETE };
