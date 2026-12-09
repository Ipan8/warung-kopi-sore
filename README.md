# Warung Kopi Sore + Ojek Kilat — Open Agentic Web Challenge

Two open agentic websites that call each other, built for the
[Cognizant Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/)
(Devpost, submit by 11 Jan 2027 23:00 WIB). Solo entry by Garasi Gerobak / Ipan8.

## What it is

**Warung Kopi Sore** (`kopi/`) is an Indonesian coffee shop website. It has a real
menu (10 drinks, IDR prices, allergens), a cart, pickup/delivery checkout, and
order status — all working without any AI. Its browser assistant answers from
the shop's real data, fills the cart, and places demo orders.

**Ojek Kilat** (`kilat/`) is a delivery courier website: live fee quotes for five
Yogyakarta areas, courier availability, demo booking, and tracking.

The coffee assistant delegates delivery to the courier network through the open
agentic web peer protocol (manifest fetch → exact-name match → visitor consent
card → the peer network runs in the caller's browser on the caller's key). The
courier can ask the coffee site back for an order's status. No platform sits in
the middle, and the shop pays nothing for model calls — the visitor brings
their own key (BYOK).

## Spec conformance

Built to the [Worldwide Agentic Web MVP spec 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md)
(18 Nov 2026). Each site publishes:

- `agent-manifest.json` — networks, front agent, router metadata, peer policy
- `<network>.network.json` — resolved Neuro SAN agent-network definition
- `links.json` — peer-network link map
- `agent-mcp.json` — `available: false` (static bundle, no MCP facade)
- `.well-known/nsdeploy.json` + `nsdeploy-agent.json` — discovery metadata
- `bridge/` — action bridge other agent sites load (shared reads only; writes
  need the visitor to confirm on the site itself)
- `runtime/runtime.js` — an **original** minimal runtime implementing the
  spec's minimum behaviors (§3.1): parse/validate, agent loop, BYOK, peer
  loading with consent, confirmation before irreversible actions, receipts,
  unknown-outcome handling, bounded execution (max steps 12, ≤4 peer calls per
  message, 1 per partner, 600s per message). It is not a copy of the reference
  runtime; the spec (§1) allows alternate implementations that produce and
  consume the same public artifacts.

## Run locally

```sh
# Terminal 1 — coffee shop on :8081
python3 -m http.server 8081 --directory kopi
# Terminal 2 — courier on :8082
python3 -m http.server 8082 --directory kilat
```

Open http://127.0.0.1:8081/. The shop works without a key. For the assistant,
open **AI model settings**, enter an OpenAI-compatible provider base URL, model,
and your own API key, then save. The key stays in your browser (localStorage)
and is sent only to your provider — never to a peer site. Delete it any time.

Note: `python -m http.server` does not send CORS headers, so cross-site peer
calls need a server that does (or the deployed sites, which ship `_headers`).
For local peer testing use the verify script's server, or serve with the
`_headers`-aware host of your choice.

## Tests

```sh
node --test kopi/tests/*.test.mjs kilat/tests/*.test.mjs   # 21 tests
node verify-2026-12-09/verify.mjs                          # full QC (HTTP + browser + live LLM)
```

## Deploy

Two static sites (one per folder). After deploying, replace the local peer
origins (`http://127.0.0.1:8081`, `http://127.0.0.1:8082`) with the public
origins in: each site's `<network>.network.json` (peer URL + `link_labels`),
`links.json`, and `agent-manifest.json` (`allowed_peers`). Then re-run the
verify script and update the Devpost submission links. See `SUBMIT-PREP.md`.

## Live vs mocked (honest note)

- LIVE: shop data, cart, checkout, order status, delivery quotes, availability,
  booking, agent loop, peer loading, consent, confirmation, receipts.
- DEMO (in-memory only): orders and deliveries live in page memory; no food is
  made, no courier is dispatched, no payment is collected. Stated on both sites.
- NO mock LLM: the assistant needs a visitor key. Without one it stops with a
  clear setup error instead of guessing.

## License

Apache-2.0 (same as the spec repo this entry builds on).
