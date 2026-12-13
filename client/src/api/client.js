const API_URL = (import.meta.env?.VITE_API_URL || "http://localhost:5001/api").replace(/\/$/, "");
const TOKEN_KEY = "incidentdesk.token";

export class ApiError extends Error {
  constructor(message, { status = 0, code = "ERROR", details = [] } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details || [];
  }

  /** Field errors as { fieldName: message } for showing next to form inputs */
  get fieldErrors() {
    return Object.fromEntries(this.details.filter((d) => d.field).map((d) => [d.field, d.message]));
  }
}

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

let onUnauthorized = () => {};
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

/**
 * Sends a request to the API and returns `data` from { success, data }.
 * Never assumes the response is JSON: HTML or empty bodies become a readable ApiError.
 */
export async function request(path, { method = "GET", body, query, signal } = {}) {
  const url = new URL(`${API_URL}${path}`);
  Object.entries(query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, value);
  });

  const token = tokenStore.get();
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err?.name === "AbortError" || signal?.aborted) throw err;
    throw new ApiError("Cannot reach the server. Check that the API is running and try again.", { code: "NETWORK_ERROR" });
  }

  const isJson = (response.headers.get("content-type") || "").includes("application/json");
  let payload = null;
  if (isJson) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!payload) {
    // A non-JSON 401 (e.g. from a proxy) is still a genuine authentication
    // failure: treat it like a JSON 401 so the session is cleared consistently.
    if (response.status === 401 && token) onUnauthorized();
    throw new ApiError(`The server sent an unexpected response (HTTP ${response.status}).`, {
      status: response.status,
      code: "BAD_RESPONSE",
    });
  }

  if (!response.ok || payload.success === false) {
    const { message = `Request failed (HTTP ${response.status})`, code, details } = payload.error || {};
    if (response.status === 401 && token) onUnauthorized();
    throw new ApiError(message, { status: response.status, code, details });
  }

  return payload.data;
}
