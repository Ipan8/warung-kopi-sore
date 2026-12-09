# STRATEGY — Cognizant Open Agentic Web Challenge
Workdir: `~/workspace/cognizant-agentic-web/` | Deadline: **11 Jan 2027 23:00 WIB** (11 Jan 2027 08:00 PT)
Team: solo (Garasi Gerobak / Ipan8). Entry language: English. Free entry, $0 spent.

## Concept (one line)
**Warung Kopi Sore** (Indonesian coffee shop) whose browser assistant takes orders —
and delegates delivery to a second agent site, **Ojek Kilat** (courier), through the
open agentic web peer protocol, with visitor consent and confirmation-gated booking.

## Why this wins (criteria mapping — Stage 2, four equally weighted criteria)

| Criterion | How this entry scores on it |
|---|---|
| Technological Implementation | Full spec surface, not just a chat box: public `agent-manifest.json`, resolved network JSON (Neuro SAN data model), `links.json`, `agent-mcp.json`, `.well-known/` discovery, `bridge/` page, BYOK settings, peer-network loading with exact-name match + consent card + caller-owned router/key, budgets (max steps 12, ≤4 peer calls/message, 1 per partner), confirmation dialogs for irreversible actions, receipts, unknown-outcome handling, observable execution trace. Two networks, two front agents + specialists. |
| Design | A complete shop, not a PoC: real menu (10 drinks, IDR prices, allergens/dietary labels), cart, pickup/delivery checkout, opening hours, order status lookup — all working WITHOUT the assistant. Assistant is an embedded panel, mobile-first (360px), clean. Courier site is a complete second product (quote → availability → book → track). |
| Potential Impact | Real problem, real audience: millions of Indonesian warungs cannot afford closed-platform chatbots. An open agentic website lets any customer's agent order and arrange delivery with zero platform fee to the shop (BYOK: the visitor funds their own model calls). Shared with the community: the original minimal runtime + both networks are published open-source (Apache-2.0) as reusable building blocks. |
| Quality of the Idea | Non-obvious use: the delivery leg is a *second agent site*, not a function call — the coffee assistant asks the courier's assistant, which asks the coffee site back for order status. Cross-site delegation with consent is the spec's headline feature and the part most entries will skip. |

## Architecture

```
~/workspace/cognizant-agentic-web/
  kopi/                    # Site 1 — Warung Kopi Sore (coffee shop)
    index.html             # shop UI: menu, cart, checkout, order status + assistant panel
    styles.css
    script.js              # App.page: state + operations (same methods for buttons and agent)
    site-actions.js        # action registry: get_shop_state, add_to_cart,
                           #   set_cart_quantities, place_demo_order, get_order_status
    site.js                # mounts assistant: chat, BYOK settings, consent card,
                           #   confirmation dialog, execution trace
    runtime/runtime.js     # ORIGINAL minimal runtime (parse/validate, agent loop,
                           #   BYOK, peer loading, budgets, receipts) — no copied code
    agent-manifest.json    # network warung_kopi, front_man kopi_assistant
    warung_kopi.network.json
    links.json             # warung_kopi -> ojek_kilat peer URL
    agent-mcp.json         # available:false (static bundle, no MCP facade)
    .well-known/nsdeploy.json, nsdeploy-agent.json
    bridge/action-bridge.html, bridge/bridge-actions.js
    tests/                 # node --test: manifest/network validation, action unit tests,
                           #   runtime validation + budget tests
  kilat/                   # Site 2 — Ojek Kilat (courier), same shape, smaller
    index.html, styles.css, script.js, site-actions.js, site.js
    runtime/runtime.js     # same original runtime (shared file, copied within workdir)
    agent-manifest.json    # network ojek_kilat, front_man kurir_assistant
    ojek_kilat.network.json
    links.json, agent-mcp.json, .well-known/, bridge/
    tests/
  spec-repo/               # REFERENCE ONLY — read as text, never copied/run (see GATE-RECEIPT §6)
  GATE-RECEIPT.md, STRATEGY.md, SUBMIT-PREP.md, DRAFT-SUBMISSION.md,
  packaging-manifest.md, ivan-steps.json
  verify-YYYY-MM-DD/       # QC evidence (verify-result.json CLEAN + screenshots)
  demo-video/              # video script + recorded demo (<2 min, YouTube, Ivan uploads)
```

### Networks

**warung_kopi** (front agent `kopi_assistant`; specialists: `barista` for menu/allergen
knowledge, `cashier` for orders — delegated by the front agent with a `request` param):
- `website_get_shop_state` (read): menu, prices (IDR), allergens, opening hours, address, cart, order status
- `website_add_to_cart` (write): add drink + qty, validates menu id + qty
- `website_set_cart_quantities` (write): change/remove cart lines, version-checked
- `website_place_demo_order` (irreversible): creates demo order (in-memory, no payment), confirmation dialog first, returns receipt with order number; then asks the courier peer for delivery if delivery chosen
- `website_get_order_status` (read): order by number
- Peer tool: `https://<kilat-origin>/ojek_kilat` (courier network) — called only after the visitor agrees on the consent card; request ≤140 chars shown on the card; no names/emails/phone/order codes in the request (only area + items count + total weight class)

**ojek_kilat** (front agent `kurir_assistant`):
- `website_get_delivery_quote` (read): fee by area + weight class, live from its own rate table
- `website_check_courier_availability` (read): couriers available now in the area
- `website_book_delivery` (irreversible): books a courier, confirmation dialog first, returns delivery number + ETA; shared with callers via bridge write-window
- `website_get_delivery_status` (read): delivery by number
- Peer tool back: `https://<kopi-origin>/warung_kopi` (read-only: order status)

### Runtime (original, spec-shaped)
- Parse + validate network JSON before any model call (reject malformed, duplicate/missing agent refs, invalid front agent).
- Agent loop: OpenAI-compatible `/v1/chat/completions` (BYOK: base URL + model + key from visitor settings; key in origin-scoped localStorage, deletable, never in URLs/prompts/traces/peer requests; default router Otari `https://api.otari.ai/api/v1`, default model `alibaba/qwen3.8-flash` as hint).
- Tool calling: `website_*` tools from the site-actions registry + peer networks as tools (URL-named). Model-visible schemas from the registry + network function parameters.
- Confirmation: irreversible actions show a review dialog (action, destination, arguments, receipt preview) before running; refusal = cancelled, no retry unless asked.
- Budgets: max_steps 12 per message, ≤4 peer calls per message, 1 per partner, elapsed-time cap; over-budget = visible error, fail closed.
- Peer loading: fetch peer `agent-manifest.json` → exact network-name match (else fail) → fetch network JSON → validate → run peer front agent locally on the caller's router/key/limits. Peer never receives the key and cannot change the router. Private context: none forwarded (deny-by-default).
- Observable trace: router, contacted origins, agent/tool calls, consent decisions, errors, receipts — no secrets.
- Grounding: facts only from tool results; never invent prices/times/IDs/statuses; "I don't know" when a tool has no fact.

### Live vs mocked (honest note for the submission)
- LIVE: shop data, cart, checkout, order status, delivery quote/availability/booking, agent loop, peer loading, consent, confirmation, receipts — all real code running in the browser.
- DEMO (in-memory, no real-world effect): orders and deliveries live only in page memory; no food is made, no courier is dispatched, no payment is collected. Stated plainly on both sites and in the submission.
- NO mock LLM: the assistant needs a visitor key (BYOK). Without a key it stops with a clear setup error. Testing uses the builder's own Gemini key via its OpenAI-compatible endpoint; the key is never in any published file.

## Kemasan (hackathon-submit-checklist — hard dates)

Deadline 11 Jan 2027 23:00 WIB.
- **T-72j — 8 Jan 2027 23:00 WIB: KEMASAN SELESAI.** Video demo recorded (<2 min, first frame = product running), README final, live URLs HTTP 200 (both sites, from VM and outside), screenshots taken.
- **T-48j — 9 Jan 2027 23:00 WIB: VERIFIKASI.** QC clean pass (verify-result.json CLEAN + evidence dir), shadow judge run, all Ivan steps listed with due dates.
- **T-24j — 10 Jan 2027 23:00 WIB: LANGKAH IVAN SELESAI.** Repo public, video on YouTube, Devpost registered.
- **Submit target: 10 Jan 2027** (≥24h before deadline). Submit is Ivan's step (Devpost login ipan888).

## Ivan steps (exact, dated — full list in ivan-steps.json)
1. Create public GitHub repo (after build is QC-clean) — due 9 Jan 2027.
2. Upload demo video to YouTube (public) — due 9 Jan 2027. (Video file recorded by Suneo.)
3. Register on Devpost (account ipan888) + submit with live URLs + video link + screenshots — due 10 Jan 2027.
4. If we win: prize affidavit + W-8BEN (non-US) within 10 business days of forms arriving.

## Demo video script (<2 min, English VO, screen recording)
0:00–0:08 — Hook: "A warung kopi with no app, no chatbot subscription — its website IS the agent."
0:08–0:35 — The shop: menu, cart, checkout work without any AI. Add two Es Kopi Susu, checkout for delivery.
0:35–1:15 — The assistant: ask "Which drinks are dairy-free?" (grounded answer from tools) → "Deliver this order to Kebayoran" → consent card appears → courier network answers with a quote → confirmation dialog → receipt with order + delivery numbers.
1:15–1:45 — The peer side: open the courier site, ask for the delivery status — it asks the coffee site back. Show the trace: origins contacted, key never leaves the browser.
1:45–2:00 — Close: "Two websites, one open protocol. No platform in the middle." + links.

## Juri Bayangan (rencana — gate submit, T-48j 9 Jan 2027)
- **Model juri:** vision judge — screenshots + video frames of the LIVE sites (desktop + 360px) + network JSON + README, dinilai per kriteria resmi (Technological Implementation / Design / Potential Impact / Quality of the Idea, bobot sama).
- **Pembanding:** contoh resmi repo (pizza/guesthouse/harbor) sebagai baseline median; ShipWrapped (77%) sebagai patokan kualitas Suneo sendiri.
- **Ambang:** ≥60% SUBMIT; 40–60% revisi sekali lalu nilai ulang; <40% tahan (gratis — tetap submit hanya kalau QC CLEAN dan waktu mepet, dengan kelemahan dicatat jujur).
- **Mock teks hanya cek kewarasan** — bukan gate. Gate adalah vision (screenshot + video), karena juri menilai produk yang dilihat, bukan deskripsi.
- Dijalankan di T-48j (9 Jan 2027) setelah QC clean pass; hasilnya dicatat di SHADOW-JUDGE.md.

## Risks (from GATE-RECEIPT §4)
W1 original runtime vs reference (mitigated by byte-shape-compatible artifacts + §6 interop self-test);
W2 judges need their own key (mitigated: shop works without assistant + clear setup error + video shows it live);
W3 two public deployments needed (Netlify x2; same-origin fallback);
W4 only 3 paid places (build to top-3 bar); W5 Ivan steps at the end (dated schedule above);
W6 spec is a moving draft (pinned to MVP 0.3, 18 Nov 2026).
