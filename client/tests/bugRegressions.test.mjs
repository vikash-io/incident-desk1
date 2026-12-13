import test from "node:test";
import assert from "node:assert/strict";

// Minimal browser globals for importing client/src/api/client.js in Node
const storage = new Map();
globalThis.localStorage = {
  getItem: (k) => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: (k) => storage.delete(k),
};

const { request, setUnauthorizedHandler, tokenStore, ApiError } = await import("../src/api/client.js");

test("Bug 1 regression: 403 Forbidden preserves token and does not trigger logout handler", async () => {
  let unauthorizedCalls = 0;
  setUnauthorizedHandler(() => {
    unauthorizedCalls += 1;
    tokenStore.clear();
  });
  tokenStore.set("valid-responder-token");

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ success: false, error: { message: "Forbidden", code: "FORBIDDEN" } }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });

  try {
    await assert.rejects(() => request("/users"), (err) => err instanceof ApiError && err.status === 403);
    assert.equal(unauthorizedCalls, 0);
    assert.equal(tokenStore.get(), "valid-responder-token");
  } finally {
    globalThis.fetch = originalFetch;
    tokenStore.clear();
  }
});

test("Bug 1 regression: 401 Unauthorized triggers logout handler when token is present", async () => {
  let unauthorizedCalls = 0;
  setUnauthorizedHandler(() => {
    unauthorizedCalls += 1;
    tokenStore.clear();
  });
  tokenStore.set("expired-token");

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ success: false, error: { message: "Unauthorized", code: "UNAUTHORIZED" } }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });

  try {
    await assert.rejects(() => request("/auth/me"), (err) => err instanceof ApiError && err.status === 401);
    assert.equal(unauthorizedCalls, 1);
    assert.equal(tokenStore.get(), null);
  } finally {
    globalThis.fetch = originalFetch;
    tokenStore.clear();
  }
});

test("Bug 2 regression: aborted request rethrows AbortError instead of NETWORK_ERROR", async () => {
  const controller = new AbortController();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (_url, { signal }) =>
    new Promise((_resolve, reject) => {
      signal.addEventListener("abort", () => {
        const err = new Error("The operation was aborted");
        err.name = "AbortError";
        reject(err);
      });
    });

  try {
    const promise = request("/incidents/123", { signal: controller.signal });
    controller.abort();
    await assert.rejects(() => promise, (err) => err?.name === "AbortError" && !(err instanceof ApiError));
  } finally {
    globalThis.fetch = originalFetch;
  }
});
