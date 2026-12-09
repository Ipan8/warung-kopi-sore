// Runtime tests — run: node --test tests/*.test.mjs
// The LLM and the peer site are stubbed; the shop/courier logic is real.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRuntime, validateNetwork, lookupNetwork } from "../runtime/runtime.js";
import { ACTIONS } from "../site-actions.js";
import { App } from "../script.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));
const kopiNetwork = readJson("../warung_kopi.network.json");
const kopiManifest = readJson("../agent-manifest.json");
const kilatNetwork = readJson("../../kilat/ojek_kilat.network.json");
const kilatManifest = readJson("../../kilat/agent-manifest.json");
const kilatActions = (await import("../../kilat/site-actions.js")).ACTIONS;

const toolCall = (id, name, args) => ({
  role: "assistant", content: null,
  tool_calls: [{ id, type: "function", function: { name, arguments: JSON.stringify(args) } }],
});
const finalText = (text) => ({ role: "assistant", content: text });

function makeFetch(script, files = {}) {
  return async (url) => {
    const u = String(url);
    if (u.endsWith("/chat/completions")) {
      const next = script.shift();
      if (!next) throw new Error("stub LLM ran out of scripted replies");
      return { ok: true, status: 200, json: async () => ({ choices: [{ message: next }] }), text: async () => "{}" };
    }
    if (files[u]) return { ok: true, status: 200, json: async () => files[u], text: async () => JSON.stringify(files[u]) };
    return { ok: false, status: 404, json: async () => ({}), text: async () => "not found" };
  };
}

const peerFiles = {
  "http://127.0.0.1:8082/agent-manifest.json": kilatManifest,
  "http://127.0.0.1:8082/ojek_kilat.network.json": kilatNetwork,
};

function baseRuntime({ script, hooks = {}, network = kopiNetwork, files = peerFiles }) {
  const traces = [];
  return {
    traces,
    runtime: createRuntime({
      network,
      manifest: kopiManifest,
      actions: ACTIONS,
      llm: { baseUrl: "https://llm.test/v1", model: "test-model", apiKey: "test-key" },
      fetchImpl: makeFetch(script, files),
      hooks: {
        onTrace: (m) => traces.push(m),
        onConsent: async () => true,
        onConfirm: async () => true,
        loadPeerActions: async () => kilatActions,
        ...hooks,
      },
    }),
  };
}

test("validateNetwork accepts both real networks and rejects broken ones", () => {
  assert.equal(validateNetwork(kopiNetwork).ok, true);
  assert.equal(validateNetwork(kilatNetwork).ok, true);
  assert.ok(validateNetwork({}).errors.length > 0);
  const dup = JSON.parse(JSON.stringify(kopiNetwork));
  dup.tools.push(JSON.parse(JSON.stringify(dup.tools[0])));
  assert.match(validateNetwork(dup).errors.join(" "), /duplicate agent/);
  const badCallee = JSON.parse(JSON.stringify(kopiNetwork));
  badCallee.tools[0].tools.push("no_such_agent");
  assert.match(validateNetwork(badCallee).errors.join(" "), /unknown agent/);
});

test("lookupNetwork finds exact names only; manifest hocon files exist", () => {
  assert.equal(lookupNetwork(kopiManifest, "warung_kopi").front_man, "kopi_assistant");
  assert.equal(lookupNetwork(kopiManifest, "warung_kopi2"), null);
  assert.equal(lookupNetwork(kilatManifest, "ojek_kilat").front_man, "kurir_assistant");
  assert.ok(fs.existsSync(path.join(root, "../warung_kopi.network.json")));
  assert.ok(fs.existsSync(path.join(root, "../../kilat/ojek_kilat.network.json")));
});

test("chat dispatches website_get_shop_state and grounds the answer in real menu data", async () => {
  const { runtime } = baseRuntime({
    script: [toolCall("c1", "website_get_shop_state", {}), finalText("The menu has 10 drinks. Kopi Tubruk costs Rp12.000.")],
  });
  const result = await runtime.chat("What is on the menu?");
  assert.match(result.text, /Kopi Tubruk/);
  const toolMsg = result.messages.find((m) => m.role === "tool");
  assert.ok(toolMsg, "expected a tool result message");
  const payload = JSON.parse(toolMsg.content);
  assert.equal(payload.status, "succeeded");
  assert.equal(payload.result.menu.length, 10);
  assert.equal(payload.result.menu[0].price, 12000);
});

test("peer call asks consent, loads the exact peer network, and returns its grounded quote", async () => {
  const consents = [];
  const { runtime, traces } = baseRuntime({
    script: [
      toolCall("c1", "peer_ojek_kilat", { request: "What is delivery to Prawirotaman for a standard parcel?" }),
      toolCall("c2", "website_get_delivery_quote", { area: "Prawirotaman", weightClass: "standard" }),
      finalText("Delivery to Prawirotaman costs Rp10.000, about 20 min. 2 couriers available."),
      finalText("The courier says delivery to Prawirotaman costs Rp10.000, about 20 minutes."),
    ],
    hooks: { onConsent: async (c) => { consents.push(c); return true; } },
  });
  const result = await runtime.chat("How much is delivery to Prawirotaman?");
  assert.match(result.text, /Rp10\.000/);
  assert.equal(consents.length, 1);
  assert.equal(consents[0].origin, "http://127.0.0.1:8082");
  assert.ok(traces.some((t) => t.includes("Contacting peer")));
  assert.ok(traces.some((t) => t.includes("Key stays in this browser")));
});

test("declined confirmation cancels the order and nothing is created", async () => {
  App.page.addToCart("kopi-tubruk", 1);
  const version = App.page.cart.version;
  const { runtime } = baseRuntime({
    script: [
      toolCall("c1", "website_place_demo_order", { name: "Dewi", fulfillment: "pickup", cartVersion: version }),
      finalText("No problem — nothing was ordered."),
    ],
    hooks: { onConfirm: async () => false },
  });
  const before = App.page.orders.length;
  const result = await runtime.chat("Order one Kopi Tubruk for pickup. My name is Dewi.");
  assert.equal(App.page.orders.length, before);
  const toolMsg = result.messages.find((m) => m.role === "tool");
  assert.equal(JSON.parse(toolMsg.content).status, "cancelled");
});

test("confirmed order creates receipt WKS-1001 and clears the cart", async () => {
  const version = App.page.cart.version;
  const { runtime } = baseRuntime({
    script: [
      toolCall("c1", "website_place_demo_order", { name: "Dewi", fulfillment: "pickup", cartVersion: version }),
      finalText("Done! Your order is WKS-1001."),
    ],
  });
  const result = await runtime.chat("Order one Kopi Tubruk for pickup. My name is Dewi.");
  assert.match(result.text, /WKS-1001/);
  assert.equal(App.page.orders.at(-1).number, "WKS-1001");
  assert.equal(App.page.getState().cart.total, 0);
});

test("step budget stops a looping model with a visible error", async () => {
  const small = { ...kopiNetwork, max_steps: 2 };
  const script = Array.from({ length: 5 }, (_, i) => toolCall(`c${i}`, "website_get_shop_state", {}));
  const { runtime } = baseRuntime({ script, network: small });
  await assert.rejects(() => runtime.chat("What is on the menu?"), /Step budget/);
});

test("chat retries a network fetch failure twice and then succeeds", async () => {
  let calls = 0;
  const flakyNet = async (url) => {
    const u = String(url);
    if (u.endsWith("/chat/completions")) {
      calls += 1;
      if (calls <= 2) throw new Error("fetch failed");
      const msg = finalText("The menu has 10 drinks.");
      return { ok: true, status: 200, json: async () => ({ choices: [{ message: msg }] }), text: async () => "{}" };
    }
    return { ok: false, status: 404, json: async () => ({}), text: async () => "not found" };
  };
  const runtime = createRuntime({
    network: kopiNetwork, manifest: kopiManifest, actions: ACTIONS,
    llm: { baseUrl: "https://llm.test/v1", model: "test-model", apiKey: "test-key" },
    fetchImpl: flakyNet,
    hooks: { onTrace: () => {} },
  });
  const result = await runtime.chat("What is on the menu?");
  assert.equal(calls, 3);
  assert.match(result.text, /10 drinks/);
});

test("chat retries a transient 503 twice and then succeeds", async () => {
  let calls = 0;
  const flaky = async (url) => {
    const u = String(url);
    if (u.endsWith("/chat/completions")) {
      calls += 1;
      if (calls <= 2) {
        return { ok: false, status: 503, json: async () => ({}), text: async () => "overloaded" };
      }
      const msg = finalText("The menu has 10 drinks.");
      return { ok: true, status: 200, json: async () => ({ choices: [{ message: msg }] }), text: async () => "{}" };
    }
    return { ok: false, status: 404, json: async () => ({}), text: async () => "not found" };
  };
  const runtime = createRuntime({
    network: kopiNetwork, manifest: kopiManifest, actions: ACTIONS,
    llm: { baseUrl: "https://llm.test/v1", model: "test-model", apiKey: "test-key" },
    fetchImpl: flaky,
    hooks: { onTrace: () => {} },
  });
  const result = await runtime.chat("What is on the menu?");
  assert.equal(calls, 3);
  assert.match(result.text, /10 drinks/);
});

test("chat without a key fails with a clear setup error, not a silent guess", async () => {
  const runtime = createRuntime({
    network: kopiNetwork, manifest: kopiManifest, actions: ACTIONS,
    llm: { baseUrl: "https://llm.test/v1", model: "test-model", apiKey: "" },
    fetchImpl: makeFetch([]),
    hooks: {},
  });
  await assert.rejects(() => runtime.chat("Hello"), /No API key saved/);
});
