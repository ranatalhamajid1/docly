export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function api(method, path, body) {
  let response;
  try {
    const sending = method !== "GET" && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) };
    response = await fetch(`/api${path}`, { method, ...sending });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection, then try again.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, data?.error ?? "The server didn't answer. Try again in a minute.");
  return data;
}
