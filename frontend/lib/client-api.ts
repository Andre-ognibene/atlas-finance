// Chamadas feitas no navegador, sempre pelo proxy /api/backend.

type Method = "GET" | "POST" | "PATCH" | "DELETE";

function formatError(data: unknown): string {
  if (data && typeof data === "object" && "detail" in data) {
    const detail = (data as { detail: unknown }).detail;

    if (typeof detail === "string") {
      const messages: Record<string,string> = {
        "You already have an account with this name":"Já existe uma conta com esse nome.",
        "You already have a category with this name for this type":"Já existe uma categoria com esse nome e tipo.",
        "Origin account is inactive":"A conta de origem está inativa.",
        "Destination account is inactive":"A conta de destino está inativa.",
        "Category is inactive":"A categoria está inativa.",
        "Origin and destination accounts must be different":"Selecione contas diferentes para a transferência.",
        "Unable to connect to the server":"Não foi possível conectar à API.",
        "Invalid origin":"Use o endereço definido em APP_ORIGIN para acessar o Atlas."
      };
      return messages[detail] ?? "Não foi possível concluir a operação. Confira os dados e tente novamente.";
    }

    if (Array.isArray(detail)) {
      return "Dados inválidos. Confira os campos e o valor informado.";
    }
  }

  return "Não foi possível concluir a operação.";
}

export async function apiRequest<T = void>(
  method: Method,
  path: string,
  body?: unknown
): Promise<T> {
  const response = await fetch(`/api/backend${path}`, {
    method,
    headers:
      body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (response.status === 401) {
    // Redirecionamento completo (não o router) para descartar o estado
    // da sessão anterior ao voltar para o login.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/login";
    throw new Error("Sua sessão expirou. Entre novamente.");
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const data: unknown = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(formatError(data));
  }

  return data as T;
}
