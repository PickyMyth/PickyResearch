export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const response = await fetch("/api/" + path, {
    method,
    credentials: "same-origin",
    headers: body !== undefined ? { "Content-Type": "application/json" } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  let data: any;
  try {
    data = await response.json();
  } catch {
    throw new ApiError(response.status, "Unexpected server response.");
  }
  if (!response.ok)
    throw new ApiError(response.status, data?.error || "Request failed.");
  return data as T;
}
