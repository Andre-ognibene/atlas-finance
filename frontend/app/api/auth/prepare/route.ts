// Uma única sondagem por instância enquanto a anterior estiver em andamento.
// Nenhum dado de sessão é enviado ao endpoint de saúde.
let pending: Promise<void> | undefined;
let readyUntil = 0;

async function prepare(base: string) {
  const res = await fetch(new URL("/health/db", base), {
    cache: "no-store",
    signal: AbortSignal.timeout(60000),
  });
  await res.body?.cancel();
  if (res.ok) readyUntil = Date.now() + 120000;
}

export async function POST(request: Request) {
  if (request.headers.get("origin") !== process.env.APP_ORIGIN)
    return new Response(null, { status: 403 });
  const base = process.env.API_BASE_URL;
  if (base && Date.now() >= readyUntil) {
    pending ??= prepare(base)
      .catch(() => undefined)
      .finally(() => {
        pending = undefined;
      });
    await pending;
  }
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}
