# DRAFT SUBMISSION — Cognizant Open Agentic Web Challenge
Title: **Warung Kopi Sore — an open agentic coffee shop (with Ojek Kilat courier)**
Team: solo — Garasi Gerobak (Ipan8). All materials in English.

## Description (Devpost text field)

**The problem.** Millions of small Indonesian businesses — a warung kopi, a
street-food stall, a neighbourhood courier — cannot afford a chatbot
subscription or a closed-platform agent. Their customers' AI assistants cannot
find them, order from them, or arrange delivery, because there is no open way
for an agent to discover what a small shop offers and act on it.

**What we built.** Two open agentic websites that call each other:

1. **Warung Kopi Sore** — a coffee shop in Yogyakarta with a real menu (10
   drinks, IDR prices, allergens), a cart, pickup/delivery checkout, and order
   status. Its browser assistant answers from the shop's real data, fills the
   cart, and places demo orders. Three agents: a front assistant, a barista
   (menu knowledge), and a cashier (orders).
2. **Ojek Kilat** — a courier site with live fee quotes for five Yogyakarta
   areas, courier availability, demo booking, and tracking. Two agents: a
   front assistant and a dispatcher.

The coffee assistant delegates delivery to the courier network through the
open agentic web peer protocol: it fetches the courier's manifest, matches the
network by exact name, and only contacts it after the visitor agrees on a
consent card. The peer network then runs in the caller's browser, on the
caller's own model key — the courier never receives the key and cannot change
the router. The courier can ask the coffee site back for an order's status.
Placing an order and booking a delivery both open a review dialog first and
return a receipt with an order/delivery number.

**Technological Implementation.** Both sites publish the full spec surface:
`agent-manifest.json`, resolved Neuro SAN network JSON, `links.json`,
`agent-mcp.json`, `.well-known/` discovery files, and a `bridge/` page that
other agent sites load (shared reads only; writes need the visitor to confirm
on the site itself). The runtime is an original minimal implementation of the
MVP spec's minimum behaviors — parse/validate, agent loop, BYOK, peer loading
with consent, confirmation before irreversible actions, receipts,
unknown-outcome handling, bounded execution (max 12 steps, max 4 peer calls
per message, 1 per partner, 600s per message). The spec explicitly allows
alternate implementations that produce and consume the same public artifacts.

**Design.** A complete shop, not a proof of concept: the menu, cart, and
checkout work with no AI at all. The assistant is an embedded panel with
bring-your-own-key settings, a consent card, a confirmation dialog, and an
execution trace (router, origins contacted, tool calls, receipts — no secrets).
Mobile-first, verified at 360px with zero horizontal overflow.

**Potential Impact.** Any warung can copy this pattern: publish a menu as an
agent network and any customer's agent can order from it, with zero platform
fee to the shop — the visitor funds their own model calls. The runtime and
both networks are published open-source (Apache-2.0) as reusable building
blocks for other small businesses.

**Quality of the Idea.** The delivery leg is a *second agent site*, not a
function call. Cross-site delegation with consent is the spec's headline
feature — and the part most entries skip because it is the hardest to make
work. We made it work, in both directions.

## Live vs mocked (honest note)

- LIVE: shop data, cart, checkout, order status, delivery quotes,
  availability, booking, agent loop, peer loading, consent, confirmation,
  receipts.
- DEMO (in-memory only): orders and deliveries live in page memory; no food
  is made, no courier is dispatched, no payment is collected. Stated on both
  sites.
- NO mock LLM: the assistant needs a visitor key (BYOK). Without one it stops
  with a clear setup error instead of guessing. The demo video shows it
  working with a real key.

## Links (to fill after deploy)
- Coffee shop (live URL): TO FILL
- Courier peer (live URL): TO FILL
- Video (YouTube, <2 min): TO FILL
- Source: https://github.com/Ipan8/warung-kopi-sore
- Screenshots: attached (desktop + 360px, both sites)
