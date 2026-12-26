// HTTP client for the JSON API. Errors carry a status so callers can tell a
// temporary failure (offline, rate limit, server fault) from a final one.
export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
  get transient() {
    return this.status === 0 || this.status === 429 || this.status >= 500;
  }
}

export function client(user) {
  return async (path, data, method = data ? "POST" : "GET") => {
    const headers = { "X-Qubit": "1" };
    if (path !== "me" || method !== "GET")
      headers["X-Account"] = String(user?.id || 0);
    if (data) headers["Content-Type"] = "application/json";
    let res;
    try {
      res = await fetch("/api/" + path, {
        method,
        headers,
        body: JSON.stringify(data),
      });
    } catch {
      throw new ApiError("Cannot reach the server. Check your connection.", 0);
    }
    // A proxy can answer with HTML, so a parse failure is not a crash.
    const json = await res.json().catch(() => undefined);
    if (!res.ok || json === undefined)
      throw new ApiError(
        json?.error || "Could not complete request (" + res.status + ").",
        res.status,
      );
    return json;
  };
}
