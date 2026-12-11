// runtime.js — ORIGINAL minimal browser runtime for the Open Agentic Web MVP profile
// (MVP 0.3, 18 Nov 2026). Written from the spec text for the Warung Kopi Sore /
// Ojek Kilat entry. It is NOT a copy of the reference runtime: it implements the
// same public artifacts and observable behaviors the spec requires (spec §1:
// "An implementation MAY use different internal libraries or agent frameworks and
// it conforms when it produces and consumes the same public artifacts and
// observable behaviors").
//
// What it does:
//  - parse + validate a resolved network JSON before any model call (§3.1)
//  - run the agent loop against an OpenAI-compatible router with the visitor's
//    key (BYOK, §4); the key is sent only to the router, never to a peer site
//  - offer the site's registered actions as website_* tools (§2.1, §3.1)
//  - load a peer network by URL: manifest fetch -> exact-name match -> network
//    fetch -> validate -> run locally on the caller's router/key (§3.2), only
//    after the visitor agrees on a consent card (§5)
//  - confirmation dialog before irreversible actions; receipts; unknown outcomes
//    reported as unknown, never retried (§3.1, §5)
//  - bounded execution: max steps, peer-call caps, elapsed-time cap (§3.1)
//
// No DOM access at import time, so Node can import this file for tests.

export function validateNetwork(network) {
  const errors = [];
  if (!network || typeof network !== "object") return { ok: false, errors: ["network is not an object"] };
  if (!network.metadata || typeof network.metadata.description !== "string" || !network.metadata.description.trim()) {
    errors.push("metadata.description is missing or empty");
  }
  if (!Array.isArray(network.tools) || network.tools.length === 0) {
    errors.push("tools is missing or empty (a network needs at least its front agent)");
  } else {
    const names = new Set();
    for (const tool of network.tools) {
      if (!tool || typeof tool.name !== "string" || !tool.name) { errors.push("a tool has no name"); continue; }
      if (names.has(tool.name)) errors.push(`duplicate agent name: ${tool.name}`);
      names.add(tool.name);
      if (!tool.function || typeof tool.function.description !== "string" || !tool.function.description.trim()) {
        errors.push(`agent ${tool.name}: function.description is missing or empty`);
      }
      const params = tool.function?.parameters;
      if (!params || params.type !== "object" || typeof params.properties !== "object") {
        errors.push(`agent ${tool.name}: function.parameters must be a JSON Schema object`);
      }
      if (typeof tool.instructions !== "string" || !tool.instructions.trim()) {
        errors.push(`agent ${tool.name}: instructions are missing or empty`);
      }
      if (!Array.isArray(tool.tools)) {
        errors.push(`agent ${tool.name}: tools list is missing`);
      } else {
        for (const callee of tool.tools) {
          if (typeof callee !== "string") { errors.push(`agent ${tool.name}: tool entry is not a string`); continue; }
          if (callee.startsWith("http://") || callee.startsWith("https://")) continue; // peer network URL
          if (!names.has(callee) && !network.tools.some((t) => t.name === callee)) {
            errors.push(`agent ${tool.name}: calls unknown agent "${callee}"`);
          }
        }
      }
    }
    const front = network.tools.find((t) => t.name === network.front_man || t.name === network.metadata?.front_agent);
    if (network.front_man && !network.tools.some((t) => t.name === network.front_man)) {
      errors.push(`front_man "${network.front_man}" is not one of the network's agents`);
    }
    if (!front && network.tools.length > 0) {
      // front agent is the first tool when front_man is absent
    }
  }
  if (network.max_steps !== undefined && (!Number.isInteger(network.max_steps) || network.max_steps < 1 || network.max_steps > 50)) {
    errors.push("max_steps must be an integer from 1 to 50");
  }
  return { ok: errors.length === 0, errors };
}

export function lookupNetwork(manifest, name) {
  if (!manifest || !Array.isArray(manifest.networks)) return null;
  return manifest.networks.find((n) => n.name === name) || null;
}

function expandReplacements(text, network) {
  const reps = network?.commondefs?.replacement_strings;
  if (!reps || typeof text !== "string") return text;
  let out = text;
  for (const [key, value] of Object.entries(reps)) {
    out = out.split(`{${key}}`).join(String(value));
  }
  return out;
}

function isLocalUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  } catch { return false; }
}

function validateArgs(value, schema, path = "") {
  const errors = [];
  if (!schema || typeof schema !== "object") return errors;
  if (schema.type === "object") {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      errors.push(`${path || "arguments"} must be an object`);
      return errors;
    }
    for (const req of schema.required || []) {
      if (!(req in value)) errors.push(`missing required field: ${path ? path + "." : ""}${req}`);
    }
    for (const [key, sub] of Object.entries(schema.properties || {})) {
      if (!(key in value)) continue;
      errors.push(...validateArgs(value[key], sub, path ? `${path}.${key}` : key));
    }
  } else if (schema.type === "string" && typeof value !== "string") errors.push(`${path} must be a string`);
  else if (schema.type === "integer" && !Number.isInteger(value)) errors.push(`${path} must be an integer`);
  else if (schema.type === "number" && typeof value !== "number") errors.push(`${path} must be a number`);
  else if (schema.type === "boolean" && typeof value !== "boolean") errors.push(`${path} must be a boolean`);
  else if (schema.type === "array" && !Array.isArray(value)) errors.push(`${path} must be an array`);
  if (schema.enum && !schema.enum.includes(value)) errors.push(`${path} must be one of: ${schema.enum.join(", ")}`);
  return errors;
}

function peerSlug(url) {
  const last = url.split("/").filter(Boolean).pop() || "peer";
  return last.replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 40);
}

export function createRuntime({ network, manifest, actions = [], llm, hooks = {}, fetchImpl = null }) {
  const fetchFn = fetchImpl || globalThis.fetch.bind(globalThis);
  const maxSteps = network.max_steps || 12;
  const agents = new Map(network.tools.map((t) => [t.name, t]));
  const frontName = network.front_man || network.tools[0].name;
  const actionMap = new Map(actions.map((a) => [`website_${a.name}`, a]));

  // Tools visible to one agent: the site's website_* actions, plus whatever
  // that agent lists — sub-agents (by name) and peer networks (by URL).
  function toolsForAgent(agentName) {
    const tools = [];
    for (const action of actions) {
      tools.push({
        type: "function",
        function: {
          name: `website_${action.name}`,
          description: action.description,
          parameters: action.parameters,
        },
      });
    }
    const agent = agents.get(agentName);
    for (const callee of agent?.tools || []) {
      if (typeof callee !== "string") continue;
      if (callee.startsWith("http://") || callee.startsWith("https://")) {
        const label = network.link_labels?.[callee] || peerSlug(callee);
        tools.push({
          type: "function",
          function: {
            name: `peer_${peerSlug(callee)}`,
            description: `Ask the ${label} agent network (another website). Use it only for what that site offers. Keep the request short and factual; never include names, emails, phone numbers, or booking codes.`,
            parameters: {
              type: "object",
              properties: { request: { type: "string", description: "The request in plain language." } },
              required: ["request"],
            },
          },
        });
      } else if (agents.has(callee)) {
        const sub = agents.get(callee);
        tools.push({
          type: "function",
          function: {
            name: callee,
            description: sub.function.description,
            parameters: {
              type: "object",
              properties: { request: { type: "string", description: "The request in plain language." } },
              required: ["request"],
            },
          },
        });
      }
    }
    return tools;
  }

  // Transient failures are retried with backoff: model overload (429/503,
  // which the provider itself says to retry) AND network-level fetch
  // failures (egress drops, connection resets). Anything else fails fast
  // and visibly — never silently answered.
  async function callLlm(messages, tools) {
    if (!llm || !llm.apiKey) {
      const err = new Error("No API key saved. Open AI model settings, enter your provider key, and save it — the assistant cannot call a model without one.");
      err.code = "NO_KEY";
      throw err;
    }
    const base = (llm.baseUrl || "").replace(/\/$/, "");
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    let lastErr = null;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      let res;
      try {
        res = await fetchFn(`${base}/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${llm.apiKey}` },
          body: JSON.stringify({ model: llm.model, messages, tools, tool_choice: "auto" }),
        });
      } catch (e) {
        lastErr = new Error(`Model call failed: ${e.message}`);
        lastErr.code = "LLM_HTTP";
        if (attempt < 3) {
          hooks.onTrace?.(`Model call failed (${e.message}) — retrying (${attempt}/3).`);
          await sleep(attempt === 1 ? 2000 : 5000);
          continue;
        }
        throw lastErr;
      }
      if (res.ok) {
        const data = await res.json();
        return data.choices?.[0]?.message || null;
      }
      const text = await res.text().catch(() => "");
      lastErr = new Error(`Model call failed (HTTP ${res.status}). ${text.slice(0, 200)}`);
      lastErr.code = "LLM_HTTP";
      if ((res.status === 429 || res.status === 503) && attempt < 3) {
        hooks.onTrace?.(`Model overloaded (HTTP ${res.status}) — retrying (${attempt}/3).`);
        await sleep(attempt === 1 ? 2000 : 5000);
        continue;
      }
      throw lastErr;
    }
    throw lastErr;
  }

  async function loadPeerNetwork(peerUrl) {
    const url = new URL(peerUrl);
    if (url.protocol !== "https:" && !isLocalUrl(peerUrl)) {
      throw new Error(`Peer URL must use HTTPS (or loopback for local development): ${peerUrl}`);
    }
    const base = `${url.protocol}//${url.host}${url.pathname.split("/").slice(0, -1).join("/")}/`;
    const networkName = url.pathname.split("/").filter(Boolean).pop();
    const manifestRes = await fetchFn(new URL("agent-manifest.json", base).toString());
    if (!manifestRes.ok) throw new Error(`Could not fetch the peer manifest (${manifestRes.status}) from ${base}`);
    const peerManifest = await manifestRes.json();
    const entry = lookupNetwork(peerManifest, networkName);
    if (!entry) throw new Error(`Peer site has no network named "${networkName}" — refusing to run a different network.`);
    const hoconUrl = new URL(entry.hocon, base).toString();
    const netRes = await fetchFn(hoconUrl);
    if (!netRes.ok) throw new Error(`Could not fetch the peer network definition (${netRes.status})`);
    const peerNetwork = await netRes.json();
    const check = validateNetwork(peerNetwork);
    if (!check.ok) throw new Error(`Peer network failed validation: ${check.errors.join("; ")}`);
    return { manifest: peerManifest, network: peerNetwork, base, entry };
  }

  // Default peer-action loader (browser): the peer's bridge page runs in a
  // hidden iframe; shared reads are called through it by postMessage. Shared
  // writes are never executed here — the bridge answers "needsWindow" and the
  // caller opens the peer site itself. Tests override this via
  // hooks.loadPeerActions (no DOM needed there).
  const bridgeFrames = new Map();
  function ensureBridgeFrame(bridgeUrl) {
    if (typeof document === "undefined") {
      throw new Error("No DOM: a peer-action loader is required (hooks.loadPeerActions).");
    }
    if (bridgeFrames.has(bridgeUrl)) return bridgeFrames.get(bridgeUrl);
    const frame = document.createElement("iframe");
    frame.src = bridgeUrl;
    frame.style.display = "none";
    frame.setAttribute("aria-hidden", "true");
    document.body.appendChild(frame);
    const ready = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Bridge did not load: ${bridgeUrl}`)), 45000);
      frame.addEventListener("load", () => { clearTimeout(timer); resolve(frame); });
      frame.addEventListener("error", () => { clearTimeout(timer); reject(new Error(`Bridge failed to load: ${bridgeUrl}`)); });
    });
    const entry = { frame, ready };
    bridgeFrames.set(bridgeUrl, entry);
    return entry;
  }

  function bridgeCall(frame, origin, action, args) {
    return new Promise((resolve, reject) => {
      const id = `call-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
      const timer = setTimeout(() => {
        window.removeEventListener("message", onMsg);
        reject(new Error(`Bridge call timed out: ${action}`));
      }, 30000);
      function onMsg(e) {
        if (e.origin !== origin) return;
        const data = e.data || {};
        if (data.type !== "nsdeploy-result" || data.id !== id) return;
        clearTimeout(timer);
        window.removeEventListener("message", onMsg);
        resolve(data);
      }
      window.addEventListener("message", onMsg);
      frame.contentWindow.postMessage({ type: "nsdeploy-call", id, action, args }, origin);
    });
  }

  async function defaultBridgeActions(peer) {
    const bridgeRel = peer.manifest.actions?.bridge || "./bridge/action-bridge.html";
    const bridgeUrl = new URL(bridgeRel, peer.base).toString();
    const origin = new URL(peer.base).origin;
    const { frame, ready } = ensureBridgeFrame(bridgeUrl);
    await ready;
    // Ask the bridge which reads it shares.
    const list = await new Promise((resolve, reject) => {
      const id = `list-${Date.now()}`;
      const timer = setTimeout(() => reject(new Error("Bridge did not list its actions.")), 15000);
      function onMsg(e) {
        if (e.origin !== origin) return;
        const data = e.data || {};
        if (data.type !== "nsdeploy-list-result" || data.id !== id) return;
        clearTimeout(timer);
        window.removeEventListener("message", onMsg);
        resolve(data);
      }
      window.addEventListener("message", onMsg);
      frame.contentWindow.postMessage({ type: "nsdeploy-list", id }, origin);
    });
    const peerTools = peer.network.tools.flatMap((t) => t.tools || []);
    const actions = [];
    for (const name of list.reads || []) {
      // Description/schema come from the peer network's own action surface: the
      // manifest lists agentTools by name; parameters are described in the
      // network's front-agent instructions. We expose a generic string-object
      // schema and let the peer validate.
      actions.push({
        name,
        effect: "read",
        description: `Shared read from the ${peer.entry.name} site (via its bridge).`,
        parameters: { type: "object", properties: {}, required: [] },
        handler: async (args) => {
          const res = await bridgeCall(frame, origin, name, args);
          if (!res.ok) return { ok: false, reason: res.reason || `Bridge call to ${name} failed.` };
          return res.result;
        },
      });
    }
    return actions;
  }

  async function dispatchToolCall(call, state) {
    const name = call.function?.name;
    let args = {};
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch {
      return { role: "tool", tool_call_id: call.id, content: JSON.stringify({ status: "error", reason: "Tool arguments were not valid JSON." }) };
    }
    // --- Site actions ---
    if (actionMap.has(name)) {
      const action = actionMap.get(name);
      const argErrors = validateArgs(args, action.parameters);
      if (argErrors.length > 0) {
        return { role: "tool", tool_call_id: call.id, content: JSON.stringify({ status: "error", reason: `Invalid arguments: ${argErrors.join("; ")}` }) };
      }
      if (action.effect === "irreversible") {
        const check = action.check ? action.check(args) : { ok: true };
        if (!check.ok) {
          return { role: "tool", tool_call_id: call.id, content: JSON.stringify({ status: "succeeded", result: { ok: false, reason: check.reason } }) };
        }
        const confirmed = hooks.onConfirm ? await hooks.onConfirm({ action: action.name, args, check }) : false;
        if (!confirmed) {
          hooks.onTrace?.(`Visitor declined ${name} — nothing ran.`);
          return { role: "tool", tool_call_id: call.id, content: JSON.stringify({ status: "cancelled", reason: "The visitor declined. Nothing happened." }) };
        }
      }
      try {
        const result = await action.handler(args);
        hooks.onTrace?.(`${name} ran → ${result?.ok === false ? "site refused: " + result.reason : "ok"}`);
        return { role: "tool", tool_call_id: call.id, content: JSON.stringify({ status: "succeeded", result }) };
      } catch (e) {
        // A thrown error after a write may have begun: report unknown outcome, never retry.
        hooks.onTrace?.(`${name} threw — outcome unknown.`);
        return { role: "tool", tool_call_id: call.id, content: JSON.stringify({ status: "unknown", reason: `The action threw an error (${e.message}). It may or may not have happened — check the page. Do not retry.` }) };
      }
    }
    // --- Sub-agent delegation (plain delegation with a `request` param) ---
    if (agents.has(name) && name !== state.agentName) {
      if (state.agentDepth >= 3) {
        return { role: "tool", tool_call_id: call.id, content: JSON.stringify({ status: "error", reason: "Agent delegation depth limit reached." }) };
      }
      hooks.onTrace?.(`Delegating to ${name}.`);
      try {
        const answer = await chat(String(args.request || ""), {
          agent: name, depth: state.depth, budget: state.budget,
          history: [], agentDepth: state.agentDepth + 1,
        });
        return { role: "tool", tool_call_id: call.id, content: JSON.stringify({ status: "succeeded", result: { agent: name, answer: answer.text } }) };
      } catch (e) {
        return { role: "tool", tool_call_id: call.id, content: JSON.stringify({ status: "error", reason: `Delegated agent ${name} failed: ${e.message}` }) };
      }
    }
    // --- Peer networks ---
    if (name.startsWith("peer_")) {
      const current = agents.get(state.agentName);
      const peerUrl = (current?.tools || []).find((t) => typeof t === "string" && t.startsWith("http") && `peer_${peerSlug(t)}` === name);
      if (!peerUrl) {
        return { role: "tool", tool_call_id: call.id, content: JSON.stringify({ status: "error", reason: `Unknown peer tool: ${name}` }) };
      }
      if (state.peerCalls >= 4) {
        return { role: "tool", tool_call_id: call.id, content: JSON.stringify({ status: "error", reason: "Peer-call budget for this message is used up (max 4)." }) };
      }
      if (state.peerUsed.has(peerUrl)) {
        return { role: "tool", tool_call_id: call.id, content: JSON.stringify({ status: "error", reason: "This partner was already asked once in this message." }) };
      }
      const label = network.link_labels?.[peerUrl] || peerSlug(peerUrl);
      const origin = new URL(peerUrl).origin;
      const preview = String(args.request || "").slice(0, 140);
      const allowed = hooks.onConsent ? await hooks.onConsent({ origin, label, purpose: `Ask the ${label} agent network`, preview }) : false;
      if (!allowed) {
        hooks.onTrace?.(`Visitor declined contact with ${origin} — partner not asked.`);
        return { role: "tool", tool_call_id: call.id, content: JSON.stringify({ status: "cancelled", reason: "The user declined to contact the partner site." }) };
      }
      state.peerCalls += 1;
      state.peerUsed.add(peerUrl);
      hooks.onTrace?.(`Contacting peer ${origin} (${label}) — visitor agreed. Key stays in this browser.`);
      try {
        const peer = await loadPeerNetwork(peerUrl);
        // The peer's agents run locally, but its grounded reads live on the
        // peer origin: they run through the peer's bridge, never by copying
        // the peer's data into this page. Writes are never run here.
        const peerActions = hooks.loadPeerActions
          ? await hooks.loadPeerActions(peer)
          : await defaultBridgeActions(peer);
        const peerRuntime = createRuntime({
          network: peer.network, manifest: peer.manifest, actions: peerActions, llm,
          hooks, fetchImpl: fetchFn,
        });
        const answer = await peerRuntime.chat(String(args.request || ""), { depth: state.depth + 1, budget: state.budget });
        // The peer's exact origin rides in the result so the caller can cite
        // it verbatim instead of inventing a URL for the peer.
        return { role: "tool", tool_call_id: call.id, content: JSON.stringify({ status: "succeeded", result: { peer: label, origin, answer: answer.text } }) };
      } catch (e) {
        return { role: "tool", tool_call_id: call.id, content: JSON.stringify({ status: "error", reason: `Peer call failed: ${e.message}` }) };
      }
    }
    return { role: "tool", tool_call_id: call.id, content: JSON.stringify({ status: "error", reason: `Unknown tool: ${name}` }) };
  }

  async function chat(userText, opts = {}) {
    const depth = opts.depth || 0;
    const agentDepth = opts.agentDepth || 0;
    const agentName = opts.agent || frontName;
    const budget = opts.budget || { steps: 0, startedAt: Date.now() };
    if (depth > 2) throw new Error("Peer-call depth limit reached.");
    const agent = agents.get(agentName);
    if (!agent) throw new Error(`Unknown agent: ${agentName}`);
    const system = expandReplacements(agent.instructions, network);
    const messages = [
      { role: "system", content: system },
      ...(opts.history || []),
      { role: "user", content: userText },
    ];
    const tools = toolsForAgent(agentName);
    const state = { peerCalls: 0, peerUsed: new Set(), depth, budget, agentName, agentDepth };
    let steps = 0;
    while (steps < maxSteps) {
      if (Date.now() - budget.startedAt > 600000) throw new Error("Time budget for this message is used up (600s).");
      if (budget.steps >= 24) throw new Error("Step budget for this conversation is used up.");
      steps += 1;
      budget.steps += 1;
      const msg = await callLlm(messages, tools);
      if (!msg) throw new Error("The model returned an empty response.");
      messages.push(msg);
      const calls = msg.tool_calls || [];
      if (calls.length === 0) {
        const text = msg.content || "(The assistant returned no text.)";
        hooks.onTrace?.(`Assistant answered in ${steps} step(s).`);
        return { text, steps, messages };
      }
      for (const call of calls) {
        const result = await dispatchToolCall(call, state);
        messages.push(result);
      }
    }
    throw new Error(`Step budget reached (${maxSteps} steps). The request was stopped, not completed.`);
  }

  return { chat, toolsForAgent, validateNetwork, lookupNetwork, frontName };
}
