// verify.mjs — QC Round 1 for the Cognizant entry (entry-quality-control).
// Full end-to-end verification: HTTP checks, real-browser UI flows, and a LIVE
// agent-loop run with a real model (Gemini via its OpenAI-compatible endpoint).
// The Gemini key is read from ~/workspace/gemini-api/.env at runtime and is
// NEVER written to any file in this workdir.
// Run: node verify-2026-12-09/verify.mjs   (from ~/workspace/cognizant-agentic-web)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("/home/hatch/workspace/qyro-dogfight-bot/node_modules/playwright-core");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "verify-2026-12-09");
fs.mkdirSync(OUT, { recursive: true });

const checks = [];
function check(name, ok, detail = "") {
  checks.push({ name, ok: !!ok, detail: String(detail).slice(0, 500) });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? " — " + String(detail).slice(0, 200) : ""}`);
}

const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml" };
const PUBLIC_CORS = [/agent-manifest\.json$/, /\.network\.json$/, /links\.json$/, /agent-mcp\.json$/, /\.well-known\//, /bridge\//];

function serve(dir, port) {
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(req.url.split("?")[0]);
    const file = path.join(dir, urlPath === "/" ? "index.html" : urlPath);
    if (!file.startsWith(dir)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end("not found"); }
      const ext = path.extname(file);
      res.setHeader("Content-Type", MIME[ext] || "application/octet-stream");
      if (PUBLIC_CORS.some((re) => re.test(urlPath))) res.setHeader("Access-Control-Allow-Origin", "*");
      res.writeHead(200);
      res.end(data);
    });
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}

function readKey() {
  try {
    const env = fs.readFileSync("/home/hatch/workspace/gemini-api/.env", "utf8");
    const m = env.match(/GEMINI_API_KEY\s*=\s*(\S+)/);
    return m ? m[1].trim() : "";
  } catch { return ""; }
}

const KOPI = "http://127.0.0.1:8081";
const KILAT = "http://127.0.0.1:8082";

async function httpCheck(url, wantJson = false) {
  const res = await fetch(url);
  const text = await res.text();
  let json = null;
  if (wantJson) { try { json = JSON.parse(text); } catch { /* leave null */ } }
  return { status: res.status, cors: res.headers.get("access-control-allow-origin"), text, json };
}

async function main() {
  const kopiServer = await serve(path.join(ROOT, "kopi"), 8081);
  const kilatServer = await serve(path.join(ROOT, "kilat"), 8082);
  console.log("servers up: kopi 8081, kilat 8082");

  // ---------- 1. HTTP checks ----------
  for (const [site, base, files] of [
    ["kopi", KOPI, ["index.html", "agent-manifest.json", "warung_kopi.network.json", "links.json", "agent-mcp.json", ".well-known/nsdeploy.json", ".well-known/nsdeploy-agent.json", "bridge/action-bridge.html", "runtime/runtime.js", "site-actions.js", "site.js", "script.js"]],
    ["kilat", KILAT, ["index.html", "agent-manifest.json", "ojek_kilat.network.json", "links.json", "agent-mcp.json", ".well-known/nsdeploy.json", ".well-known/nsdeploy-agent.json", "bridge/action-bridge.html", "runtime/runtime.js", "site-actions.js", "site.js", "script.js"]],
  ]) {
    for (const f of files) {
      const r = await httpCheck(`${base}/${f}`, f.endsWith(".json"));
      check(`${site}: GET /${f} → 200`, r.status === 200, `HTTP ${r.status}`);
      if (f.endsWith(".json")) check(`${site}: /${f} parses as JSON`, r.json !== null);
      if (PUBLIC_CORS.some((re) => re.test(f))) check(`${site}: /${f} sends CORS *`, r.cors === "*");
    }
  }
  const kopiManifest = (await httpCheck(`${KOPI}/agent-manifest.json`, true)).json;
  const kilatManifest = (await httpCheck(`${KILAT}/agent-manifest.json`, true)).json;
  check("kopi manifest lists warung_kopi / kopi_assistant", kopiManifest?.networks?.[0]?.name === "warung_kopi" && kopiManifest.networks[0].front_man === "kopi_assistant");
  check("kilat manifest lists ojek_kilat / kurir_assistant", kilatManifest?.networks?.[0]?.name === "ojek_kilat" && kilatManifest.networks[0].front_man === "kurir_assistant");
  const kopiLinks = (await httpCheck(`${KOPI}/links.json`, true)).json;
  check("kopi links.json points at the kilat peer", kopiLinks?.networks?.warung_kopi?.ojek_kilat === `${KILAT}/ojek_kilat`, JSON.stringify(kopiLinks?.networks));

  // ---------- 2. Browser checks ----------
  const browser = await chromium.launch({
    executablePath: "/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome",
    args: ["--no-sandbox"],
  });
  const errors = [];
  async function newPage(width) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await ctx.newPage();
    page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text()}`); });
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("requestfailed", (r) => errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
    return { ctx, page };
  }

  // Kopi desktop
  {
    const { ctx, page } = await newPage(1280);
    await page.goto(`${KOPI}/`, { waitUntil: "networkidle" });
    check("kopi page loads (desktop)", await page.locator("h1").textContent().then((t) => t.includes("Warung Kopi Sore")));
    check("kopi menu renders 10 dishes", (await page.locator(".dish").count()) === 10);
    check("kopi assistant greets", await page.locator("#chat-log").textContent().then((t) => t.includes("Warung Kopi Sore assistant")));
    await page.screenshot({ path: path.join(OUT, "01-kopi-desktop.png") });
    // UI flow: add Kopi Tubruk, checkout for pickup
    await page.locator('[data-add="kopi-tubruk"]').click();
    await page.locator("#cust-name").fill("Dewi");
    await page.locator("#place-order-btn").click();
    const receipt = await page.locator("#receipt").textContent();
    check("kopi UI flow places a demo order with receipt", /WKS-\d+/.test(receipt) && receipt.includes("Rp12.000"), receipt.slice(0, 120));
    await page.screenshot({ path: path.join(OUT, "02-kopi-receipt.png") });
    // No-key chat path
    await page.locator("#chat-input").fill("Which drinks are dairy-free?");
    await page.locator("#chat-send").click();
    await page.waitForTimeout(3000);
    const chatText = await page.locator("#chat-log").textContent();
    check("kopi chat without a key fails with a clear setup error", /No API key saved/.test(chatText), chatText.slice(-200));
    await ctx.close();
  }
  // Kopi mobile 360px
  {
    const { ctx, page } = await newPage(360);
    await page.goto(`${KOPI}/`, { waitUntil: "networkidle" });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check("kopi 360px: no horizontal overflow", overflow <= 0, `overflow ${overflow}px`);
    await page.screenshot({ path: path.join(OUT, "03-kopi-360px.png") });
    await ctx.close();
  }
  // Kilat desktop + mobile
  {
    const { ctx, page } = await newPage(1280);
    await page.goto(`${KILAT}/`, { waitUntil: "networkidle" });
    check("kilat page loads (desktop)", await page.locator("h1").textContent().then((t) => t.includes("Ojek Kilat")));
    await page.locator("#quote-area").selectOption("Prawirotaman");
    await page.locator("#quote-form button[type=submit]").click();
    const quote = await page.locator("#quote-result").textContent();
    check("kilat UI quote shows Rp10.000 for Prawirotaman", quote.includes("Rp10.000"), quote.slice(0, 120));
    await page.locator("#book-area").selectOption("Prawirotaman");
    await page.locator("#book-address").fill("Jl. Prawirotaman 12, Prawirotaman");
    await page.locator("#book-form button[type=submit]").click();
    const book = await page.locator("#book-receipt").textContent();
    check("kilat UI flow books a delivery with receipt", /OKT-\d+/.test(book) && book.includes("Rp10.000"), book.slice(0, 120));
    await page.screenshot({ path: path.join(OUT, "04-kilat-desktop.png") });
    await ctx.close();
  }
  {
    const { ctx, page } = await newPage(360);
    await page.goto(`${KILAT}/`, { waitUntil: "networkidle" });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check("kilat 360px: no horizontal overflow", overflow <= 0, `overflow ${overflow}px`);
    await page.screenshot({ path: path.join(OUT, "05-kilat-360px.png") });
    await ctx.close();
  }
  await browser.close();
  check("browser run: 0 console errors, 0 page errors, 0 failed requests", errors.length === 0, errors.slice(0, 5).join(" | "));

  // ---------- 3. LIVE agent loop with a real model ----------
  const key = readKey();
  if (!key) {
    check("live LLM run (Gemini key available)", false, "no GEMINI_API_KEY in ~/workspace/gemini-api/.env");
  } else {
    const { createRuntime } = await import(path.join(ROOT, "kopi/runtime/runtime.js"));
    const { ACTIONS } = await import(path.join(ROOT, "kopi/site-actions.js"));
    const { App } = await import(path.join(ROOT, "kopi/script.js"));
    const kilatActions = (await import(path.join(ROOT, "kilat/site-actions.js"))).ACTIONS;
    const network = JSON.parse(fs.readFileSync(path.join(ROOT, "kopi/warung_kopi.network.json"), "utf8"));
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "kopi/agent-manifest.json"), "utf8"));
    const traces = [];
    const runtime = createRuntime({
      network, manifest, actions: ACTIONS,
      llm: { baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-3.5-flash-lite", apiKey: key },
      hooks: {
        onTrace: (m) => traces.push(m),
        onConsent: async () => true,
        onConfirm: async () => true,
        loadPeerActions: async () => kilatActions,
      },
    });
    let history = [];
    async function turn(text) {
      const r = await runtime.chat(text, { history });
      history = r.messages.filter((m) => m.role !== "system").slice(-12);
      return r.text;
    }
    try {
      const a1 = await turn("Which drinks are dairy-free?");
      check("live turn 1: dairy-free answer grounded in menu", /oat|dairy-free/i.test(a1) && !/Rp999/.test(a1), a1.slice(0, 300));
      const a2 = await turn("Add two Es Kopi Susu Oat to my cart.");
      check("live turn 2: cart holds 2x Es Kopi Susu Oat", App.page.getState().cart.lines.some((l) => l.id === "es-kopi-oat" && l.qty === 2), a2.slice(0, 200));
      const a3 = await turn("Order them for pickup. My name is Dewi.");
      const order = App.page.orders.at(-1);
      check("live turn 3: demo order placed with receipt", order?.number?.startsWith("WKS-") && order?.total === 40000, JSON.stringify(order));
      const a4 = await turn("How much would delivery to Prawirotaman cost for a standard parcel?");
      check("live turn 4: peer quote reaches Rp10.000 via the courier network", /10[.,]000/.test(a4), a4.slice(0, 300));
      check("live run: consent was asked before the peer contact", traces.some((t) => t.includes("Contacting peer")));
      fs.writeFileSync(path.join(OUT, "live-transcript.md"), `# Live transcript (Gemini gemini-3.5-flash-lite — verify-harness model only; the sites default to Otari qwen3.8-flash and accept any BYOK model)\n\n## Turn 1\n${a1}\n\n## Turn 2\n${a2}\n\n## Turn 3\n${a3}\n\n## Turn 4\n${a4}\n\n## Trace\n${traces.map((t) => `- ${t}`).join("\n")}\n`);
    } catch (e) {
      check("live LLM run completes all 4 turns", false, `${e.message} (trace: ${traces.slice(-3).join(" | ")})`);
      fs.writeFileSync(path.join(OUT, "live-transcript.md"), `# Live transcript — FAILED\n\nError: ${e.message}\n\n## Trace\n${traces.map((t) => `- ${t}`).join("\n")}\n`);
    }
  }

  kopiServer.close();
  kilatServer.close();

  const failed = checks.filter((c) => !c.ok);
  const result = {
    verdict: failed.length === 0 ? "CLEAN" : "NOT CLEAN",
    date: new Date().toISOString(),
    entry: "Cognizant Open Agentic Web Challenge — Warung Kopi Sore + Ojek Kilat",
    checks,
    errors: failed.map((c) => c.name),
  };
  fs.writeFileSync(path.join(OUT, "verify-result.json"), JSON.stringify(result, null, 2));
  console.log(`\nVERDICT: ${result.verdict} — ${checks.length - failed.length}/${checks.length} checks passed`);
  if (failed.length) { console.log("Failures:"); for (const f of failed) console.log(` - ${f.name}: ${f.detail}`); }
  process.exit(failed.length === 0 ? 0 : 1);
}

main().catch((e) => { console.error("verify crashed:", e); process.exit(2); });
