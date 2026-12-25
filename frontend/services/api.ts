
export async function apiFetch(
  endpoint: string,
  options: RequestInit = {}
): Promise<Response> {
  const baseUrl = process.env.API_BASE_URL;

  if (!baseUrl) {
    throw new Error("API_BASE_URL is not configured");
  }

  const headers = new Headers(options.headers);

  headers.set("Content-Type", "application/json");

  return fetch(`${baseUrl}${endpoint}`, {
    ...options,
    headers,
    cache: "no-store",
  });
}
