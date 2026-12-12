// site.js — mounts the Warung Kopi Sore assistant in the page.
// Fetches the public manifest + network, boots the original runtime, and wires
// the chat UI, BYOK settings, consent card, confirmation dialog and trace.
// The page keeps working if the assistant fails to boot.
import { createRuntime, validateNetwork, lookupNetwork } from "./runtime/runtime.js";
import { ACTIONS } from "./site-actions.js";
import { idr } from "./script.js";

const $ = (s) => document.querySelector(s);
const STORE_KEY = "ojek-byok";
const NETWORK_NAME = "ojek_kilat";

let runtime = null;
let history = [];

function trace(msg) {
  const li = document.createElement("li");
  li.textContent = `${new Date().toLocaleTimeString()} — ${msg}`;
  $("#trace").appendChild(li);
}

// Render assistant text safely: escape HTML, turn **bold** into <strong>,
// and normalize money to the shop format (IDR 40,000 -> Rp40.000).
function renderMsgText(text) {
  const normalized = String(text)
    .replace(/\bIDR\s?([\d][\d,]*)/g, (_, n) => "Rp" + n.replace(/,/g, "."))
    .replace(/\b([\d][\d,]*)\s?IDR\b/g, (_, n) => "Rp" + n.replace(/,/g, "."));
  const debulleted = normalized.replace(/(^|\s)\*\s+/g, "$1• ");
  const span = document.createElement("span");
  span.innerHTML = escapeHtml(debulleted)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*\*/g, "");
  return span;
}

function addMsg(who, text) {
  const div = document.createElement("div");
  div.className = `msg ${who === "You" ? "user" : "assistant"}`;
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  const whoEl = document.createElement("span");
  whoEl.className = "who";
  whoEl.textContent = who;
  bubble.appendChild(whoEl);
  bubble.appendChild(renderMsgText(text));
  div.appendChild(bubble);
  const log = $("#chat-log");
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return { baseUrl: "https://api.otari.ai/api/v1", model: "alibaba/qwen3.8-flash", apiKey: "" };
}

function readLlm() {
  const s = loadSettings();
  return { baseUrl: s.baseUrl, model: s.model, apiKey: s.apiKey || "" };
}

function refreshSettingsState() {
  const s = loadSettings();
  $("#set-base-url").value = s.baseUrl;
  $("#set-model").value = s.model;
  $("#set-key").value = "";
  $("#settings-state").textContent = s.apiKey
    ? `Key saved for ${s.baseUrl} (model ${s.model}). The key stays in this browser; delete it any time.`
    : "No key saved. The assistant cannot answer until you save a provider key.";
}

function askConsent({ origin, label, purpose, preview }) {
  return new Promise((resolve) => {
    $("#consent-text").textContent = `${purpose}. Request: "${preview}"`;
    $("#consent-origin").textContent = `Destination: ${origin} (${label}). Your key stays in this browser and is never sent there. This choice applies to this request only.`;
    const card = $("#consent-card");
    card.hidden = false;
    const done = (v) => { card.hidden = true; resolve(v); };
    $("#consent-allow").onclick = () => done(true);
    $("#consent-deny").onclick = () => done(false);
  });
}

function askConfirm({ action, args, check }) {
  return new Promise((resolve) => {
    const box = $("#confirm-details");
    if (action === "place_demo_order" && check && check.ok) {
      box.innerHTML = `<p><strong>Place demo order</strong> for ${escapeHtml(check.name)} — ${escapeHtml(check.fulfillment)}${check.address ? ` to ${escapeHtml(check.address)}` : ""}.</p>
        <p>${check.items.map((i) => `${escapeHtml(i.name)} × ${i.qty} — ${idr(i.lineTotal)}`).join("<br>")}</p>
        <p><strong>Total: ${idr(check.total)}</strong></p>
        <p class="fine">Demo order — no food is made, no payment is collected. This cannot be undone.</p>`;
    } else if (action === "book_delivery" && check && check.ok) {
      box.innerHTML = `<p><strong>Book delivery</strong> — ${escapeHtml(check.area)} · ${escapeHtml(check.weightClass)}.</p>
        <p>Fee: <strong>${idr(check.fee)}</strong> · ETA ${escapeHtml(check.eta)}</p>
        <p class="fine">A courier is dispatched (demo). This cannot be undone.</p>`;
    } else {
      box.innerHTML = `<p>Action <strong>${escapeHtml(action)}</strong> with arguments:</p><pre>${escapeHtml(JSON.stringify(args, null, 2))}</pre>`;
    }
    const dlg = $("#confirm-dialog");
    dlg.hidden = false;
    const done = (v) => { dlg.hidden = true; resolve(v); };
    $("#confirm-ok").onclick = () => done(true);
    $("#confirm-cancel").onclick = () => done(false);
  });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

async function boot() {
  try {
    const manifestRes = await fetch("./agent-manifest.json");
    if (!manifestRes.ok) throw new Error(`agent-manifest.json: HTTP ${manifestRes.status}`);
    const manifest = await manifestRes.json();
    const entry = lookupNetwork(manifest, NETWORK_NAME);
    if (!entry) throw new Error(`Manifest has no network named "${NETWORK_NAME}"`);
    const netRes = await fetch(entry.hocon);
    if (!netRes.ok) throw new Error(`${entry.hocon}: HTTP ${netRes.status}`);
    const network = await netRes.json();
    const check = validateNetwork(network);
    if (!check.ok) throw new Error(`Network failed validation: ${check.errors.join("; ")}`);
    runtime = createRuntime({
      network,
      manifest,
      actions: ACTIONS,
      llm: readLlm(),
      hooks: {
        onTrace: trace,
        onConsent: askConsent,
        onConfirm: askConfirm,
      },
    });
    trace(`Runtime booted: network ${NETWORK_NAME}, front agent ${runtime.frontName}.`);
    const chips = $("#sample-chips");
    for (const q of network.metadata.sample_queries || []) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = q;
      b.onclick = () => { $("#chat-input").value = q; $("#chat-input").focus(); };
      chips.appendChild(b);
    }
    try {
      const links = await (await fetch("./links.json")).json();
      const peerUrl = links?.networks?.[NETWORK_NAME]?.warung_kopi;
      if (peerUrl) $("#peer-link").href = peerUrl;
    } catch { /* peer link stays a placeholder */ }
    addMsg("Assistant", "Hello! I'm the Ojek Kilat assistant. I can quote a delivery fee, check courier availability, and book a demo delivery. I can also ask Warung Kopi Sore about an order — only after you agree. To chat with a real model, save your provider key in AI model settings below.");
  } catch (e) {
    trace(`Assistant failed to boot: ${e.message}`);
    addMsg("Assistant", `The assistant could not start (${e.message}). The shop itself still works — browse the menu and order from the page.`);
  }
}

$("#chat-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = $("#chat-input");
  const text = input.value.trim();
  if (!text) return;
  input.value = "";
  addMsg("You", text);
  if (!runtime) {
    addMsg("Assistant", "The assistant is not running (see the trace below for why).");
    return;
  }
  const send = $("#chat-send");
  send.disabled = true;
  try {
    const result = await runtime.chat(text, { history });
    addMsg("Assistant", result.text);
    history = result.messages.filter((m) => m.role !== "system").slice(-12);
  } catch (err) {
    trace(`Chat error: ${err.message}`);
    addMsg("Assistant", `I could not complete that: ${err.message}`);
  } finally {
    send.disabled = false;
    $("#chat-input").focus();
  }
});

$("#set-save").addEventListener("click", () => {
  const s = {
    baseUrl: $("#set-base-url").value.trim(),
    model: $("#set-model").value.trim(),
    apiKey: $("#set-key").value,
  };
  if (!s.baseUrl || !s.model) { $("#settings-state").textContent = "Provider base URL and model are required."; return; }
  if (!s.apiKey) { $("#settings-state").textContent = "Enter your provider API key to save."; return; }
  localStorage.setItem(STORE_KEY, JSON.stringify(s));
  refreshSettingsState();
  trace("BYOK settings saved (key stored only in this browser).");
  boot();
});

$("#set-delete").addEventListener("click", () => {
  localStorage.removeItem(STORE_KEY);
  refreshSettingsState();
  trace("BYOK settings deleted.");
  boot();
});

refreshSettingsState();
boot();
