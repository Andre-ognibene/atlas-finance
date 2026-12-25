import { apiFetch } from "@/services/api";
export async function POST(request: Request) {
  if (request.headers.get("origin") !== process.env.APP_ORIGIN)
    return new Response(null, { status: 403 });
  const data = await request.json().catch(() => null);
  if (!data) return new Response(null, { status: 400 });
  const result = await apiFetch("/auth/register", {
    method: "POST",
    body: JSON.stringify({
      full_name: data.full_name,
      email: data.email,
      password: data.password,
    }),
  }).catch(() => null);
  return new Response(null, { status: result?.status ?? 503 });
}
