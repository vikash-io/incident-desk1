// Behavioural regression tests for AuthProvider session verification and useApi
// race/keep-previous-data handling. These render the real components/hooks with
// React 19 act() + jsdom and a stubbed fetch whose responses are resolved
// manually (deferred promises) — no timers, no sleeps, no source-text checks.
//
// Run with: npm test   (from client/)
import test, { after } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientRoot = path.resolve(__dirname, "..");

// localStorage shim — identical shape to bugRegressions.test.mjs
const storage = new Map();
globalThis.localStorage = {
  getItem: (k) => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: (k) => storage.delete(k),
};

// DOM globals BEFORE importing react-dom/client
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/" });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
// Node defines a getter-only global navigator; React DOM only falls back to it
// when window.navigator is absent, so leave Node's in place.
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.MutationObserver = dom.window.MutationObserver;
globalThis.IS_REACT_ACT_ENVIRONMENT = true; // required by React 19 act()

const React = await import("react");
const { act } = React;
const { createRoot } = await import("react-dom/client");
const { createServer } = await import("vite");
const reactPlugin = (await import("@vitejs/plugin-react")).default;

// Node ESM cannot parse .jsx or resolve extensionless imports, so load the JSX
// graph through the already-installed Vite dev server (SSR transform only).
const vite = await createServer({
  configFile: false,
  root: clientRoot,
  logLevel: "silent",
  appType: "custom",
  server: { middlewareMode: true },
  optimizeDeps: { noDiscovery: true },
  plugins: [reactPlugin()],
});
after(async () => {
  await vite.close();
});

const loadSrc = (id) => vite.ssrLoadModule(id);
const { default: AuthProvider } = await loadSrc("/src/context/AuthProvider.jsx");
const { AuthContext } = await loadSrc("/src/context/contexts.js");
const { tokenStore } = await loadSrc("/src/api/client.js");
const { default: useApi } = await loadSrc("/src/hooks/useApi.js");

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

// Deterministic flush: drain microtasks inside act(). No timers, no sleeps.
async function flush() {
  await act(async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve();
  });
}

function jsonResponse(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
const errorResponse = (status, message, code) =>
  jsonResponse(status, { success: false, error: { message, code } });
const okResponse = (data) => jsonResponse(200, { success: true, data });

// fetch stub: every call returns a deferred promise the test resolves by hand.
function stubFetchDeferred() {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (url, init) => {
    const d = deferred();
    calls.push({ url: String(url), init, deferred: d });
    return d.promise;
  };
  return { calls, restore: () => { globalThis.fetch = originalFetch; } };
}

function createHarness(renderFn) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  return {
    async mount(props) {
      await act(async () => {
        root.render(renderFn(props));
      });
      await flush();
    },
    async rerender(props) {
      await act(async () => {
        root.render(renderFn(props));
      });
      await flush();
    },
    async unmount() {
      await act(async () => root.unmount());
      container.remove();
    },
  };
}

// ---------- AuthProvider ----------

function createAuthHarness() {
  let latest = null;
  function Probe() {
    latest = React.useContext(AuthContext);
    return null;
  }
  const harness = createHarness(() =>
    React.createElement(AuthProvider, null, React.createElement(Probe))
  );
  return { harness, getLatest: () => latest };
}

async function runAuthScenario(settle) {
  storage.clear();
  tokenStore.set("good-token");
  const stub = stubFetchDeferred();
  const { harness, getLatest } = createAuthHarness();
  try {
    await harness.mount();
    assert.equal(stub.calls.length, 1, "expected exactly one /auth/me call");
    assert.equal(getLatest().isChecking, true);
    assert.equal(getLatest().verificationError, false);
    settle(stub.calls[0].deferred);
    await flush();
    return { latest: getLatest(), token: tokenStore.get() };
  } finally {
    await harness.unmount();
    stub.restore();
    tokenStore.clear();
  }
}

test("AuthProvider: 500 from /auth/me preserves token and reports verificationError (not logged out)", async () => {
  const { latest, token } = await runAuthScenario((d) =>
    d.resolve(errorResponse(500, "Internal server error", "INTERNAL"))
  );
  assert.equal(token, "good-token");
  assert.equal(latest.verificationError, true);
  assert.equal(latest.isChecking, false);
  assert.equal(latest.user, null);
  assert.equal(typeof latest.retryVerification, "function");
});

test("AuthProvider: network failure from /auth/me preserves token and reports verificationError", async () => {
  const { latest, token } = await runAuthScenario((d) =>
    d.reject(new TypeError("Failed to fetch"))
  );
  assert.equal(token, "good-token");
  assert.equal(latest.verificationError, true);
  assert.equal(latest.isChecking, false);
  assert.equal(latest.user, null);
});

test("AuthProvider: genuine 401 from /auth/me clears the token and logs out", async () => {
  const { latest, token } = await runAuthScenario((d) =>
    d.resolve(errorResponse(401, "Invalid token", "UNAUTHORIZED"))
  );
  assert.equal(token, null);
  assert.equal(latest.verificationError, false);
  assert.equal(latest.isChecking, false);
  assert.equal(latest.user, null);
});

test("AuthProvider: successful verification restores the user session", async () => {
  const user = { _id: "u1", name: "Ada", role: "admin" };
  const { latest, token } = await runAuthScenario((d) => d.resolve(okResponse(user)));
  assert.equal(token, "good-token");
  assert.deepEqual(
    { _id: latest.user._id, name: latest.user.name, role: latest.user.role },
    user
  );
  assert.equal(latest.verificationError, false);
  assert.equal(latest.isChecking, false);
});

// ---------- useApi ----------

function deferredFetcher() {
  const calls = [];
  const fetcher = (signal) => {
    const d = deferred();
    calls.push({ signal, deferred: d });
    return d.promise;
  };
  return { fetcher, calls };
}

function createUseApiHarness(fetcher, options) {
  let latest = null;
  function Probe({ apiKey }) {
    latest = useApi(fetcher, apiKey, options);
    return null;
  }
  const harness = createHarness((props) => React.createElement(Probe, props));
  return { harness, getLatest: () => latest };
}

test("useApi: a stale response (older key) never overwrites newer data", async () => {
  const { fetcher, calls } = deferredFetcher();
  const { harness, getLatest } = createUseApiHarness(fetcher);
  try {
    await harness.mount({ apiKey: "A" });
    assert.equal(calls.length, 1);
    await harness.rerender({ apiKey: "B" });
    assert.equal(calls.length, 2);
    // B (newer) resolves first...
    calls[1].deferred.resolve("B-data");
    await flush();
    assert.equal(getLatest().data, "B-data");
    // ...then A (stale) resolves — must be ignored.
    calls[0].deferred.resolve("A-data");
    await flush();
    assert.equal(getLatest().data, "B-data");
  } finally {
    await harness.unmount();
  }
});

test("useApi: previous data stays visible for a new key only with keepPreviousData", async () => {
  // List behaviour: keepPreviousData:true keeps showing the old results.
  {
    const { fetcher, calls } = deferredFetcher();
    const { harness, getLatest } = createUseApiHarness(fetcher, { keepPreviousData: true });
    try {
      await harness.mount({ apiKey: "page-1" });
      calls[0].deferred.resolve(["row-1"]);
      await flush();
      assert.deepEqual(getLatest().data, ["row-1"]);
      await harness.rerender({ apiKey: "page-2" });
      // page-2 still in flight: previous rows remain visible, still loading.
      assert.equal(getLatest().loading, true);
      assert.deepEqual(getLatest().data, ["row-1"]);
      calls[1].deferred.resolve(["row-2"]);
      await flush();
      assert.deepEqual(getLatest().data, ["row-2"]);
      assert.equal(getLatest().loading, false);
    } finally {
      await harness.unmount();
    }
  }
  // Detail behaviour (default): a different key shows nothing until it loads,
  // so incident A's data is never rendered while incident B loads.
  {
    const { fetcher, calls } = deferredFetcher();
    const { harness, getLatest } = createUseApiHarness(fetcher);
    try {
      await harness.mount({ apiKey: "A" });
      calls[0].deferred.resolve("incident-A");
      await flush();
      assert.equal(getLatest().data, "incident-A");
      await harness.rerender({ apiKey: "B" });
      assert.equal(getLatest().loading, true);
      assert.equal(getLatest().data, null);
      calls[1].deferred.resolve("incident-B");
      await flush();
      assert.equal(getLatest().data, "incident-B");
    } finally {
      await harness.unmount();
    }
  }
});

test("useApi: an aborted request settling after unmount is ignored without errors", async () => {
  const { fetcher, calls } = deferredFetcher();
  const { harness, getLatest } = createUseApiHarness(fetcher);
  await harness.mount({ apiKey: "A" });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].signal instanceof AbortSignal, true);
  await harness.unmount();
  assert.equal(calls[0].signal.aborted, true);
  // Settling after unmount must not throw or update state (no React act warnings
  // are asserted here; the observable contract is: no crash, signal aborted).
  calls[0].deferred.resolve("too-late");
  await flush();
  assert.equal(getLatest().data, null);
});
