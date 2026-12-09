# GATE RECEIPT — Cognizant Open Agentic Web Challenge
Date: 9 Dec 2026. Written BEFORE any build code. Workdir: `~/workspace/cognizant-agentic-web/`

## 1. Official rules — read live 9 Dec 2026

Sources (fetched live, quoted):
- Rules: https://cognizant-agenticweb.devpost.com/rules
- Announcement: https://www.cognizant.com/us/en/ai-lab/blog/open-agentic-web-challenge
- Spec repo: https://github.com/cognizant-ai-labs/agentic-web (MVP Profile 0.3, 18 Nov 2026, `docs/worldwide_agentic_web_mvp_spec.md`, read in full)

**Dates (rules §1):**
- Submission period: 11 Nov 2026 20:00 PT – **11 Jan 2027 08:00 PT = 11 Jan 2027 23:00 WIB**
- Judging: 11–18 Jan 2027. Winners announced ~19 Jan 2027 08:00 PT (at Davos, per blog).

**Prizes (rules §8):** 1st $5,000 + $1,500 Otari credits; 2nd $3,000 + $750; 3rd $2,000 + $500; Employee Prize $250 Otari credits. One prize per submission. Total cash $13,000 (incl. $3,000? No — cash total $5,000+$3,000+$2,000 = $10,000 cash + $2,750 Otari credits; the "$13,000" headline counts cash + credits at face value).

**Eligibility (rules §3):** Individuals of age of majority; teams; orgs. NOT open to residents of Brazil, Quebec, Russia, Crimea, Cuba, Iran, North Korea, OFAC-sanctioned countries. **Indonesia is NOT excluded — Ivan is eligible.**

**What to build (rules §4):** a working open agentic website, standard open web tech, conforming to the spec at github.com/cognizant-ai-labs/agentic-web as of the start of the Submission Period. Must be publicly accessible, run consistently in a current browser, function as depicted in video/description.

**Submission must include (rules §4):**
- URL to the public agentic website, containing:
  - a publicly accessible conforming `.json` file describing an agent network and its capabilities
  - a `runtime` file that can run the agent network in the browser
  - an interface for users/agents to interact with the agent network
  - an optional interface to configure LLMs and keys (BYOK)
  - the network must be able to interact with the website, optionally with other agentic websites, and/or be called by other agentic websites
- Text description of features/functionality
- Demo video <2 minutes, YouTube public, showing the project running in a browser, entrant explaining it, no third-party trademarks/copyrighted music without permission
- One or more screenshots
- All materials in English (or with English translation)

**Judging (rules §6):**
- **Stage 1 — pass/fail:** is the project a conforming open agentic website per Submission Requirements.
- **Stage 2 — four equally weighted criteria:** Technological Implementation (how well built + how effectively it uses the spec); Design (complete, coherent product experience, not just a tech PoC); Potential Impact (credible, specific case for a real problem + real audience + does the demo address it; extra tools/services shared with the community count); Quality of the Idea (creative, non-obvious use + genuine understanding of the problem space).
- Tie-break: first criterion, then next, then panel vote.

**Other binding rules:** NO PURCHASE NECESSARY; free to enter. Project must be new or significantly updated during the Submission Period. Third-party integrations must be authorized. Original work, entrant-owned. Project must stay available free of charge without restriction for testing until Judging Period ends. Winners verified by affidavit (10 business days to return forms); non-US winners may need W-8BEN; prizes delivered within 60 days of completed forms.

## 2. Competitor / field research (numbers)

- **First edition — no prior winners exist.** Launched 12 Nov 2026 at Web Summit Lisbon (Cognizant CAI Officer Babak Hodjat keynote). Nothing to copy from a previous year; the baseline is the spec repo itself.
- **Spec repo (9 Dec 2026):** created 4 Nov 2026, 63 stars, **118 forks**, 387 commits, 4 releases, Apache-2.0. 118 forks is the lower bound of builders who pulled the starter — the real entrant count is unpublished (Devpost project gallery "hasn't published this gallery yet", checked 9 Dec 2026). If even one third of forkers submit, the field is ~40 entries for 3 cash places.
- **The tutorial baseline is the median entry.** The repo ships three worked examples every entrant can copy: Marrow Point pizza restaurant, guesthouse, harbor tours (plain + agentified pairs). Any entry that re-skins the pizza example is, by construction, the median. Our entry must demonstrably beat the tutorial.
- **Partners / judges' world:** Cognizant AI Lab, MIT Media Lab NANDA, Mozilla (Otari), AWS, UT Austin, AI Commons, ITU-T SG17. The judges care about interoperability (peer sites calling each other), not about a single chatbot.
- **Our own comparable record:** ShipWrapped (Netlify, QC CLEAN, shadow judge 77%), Relate/Knot (Devpost submitted, QC 49/49), Aevum (DoraHacks submitted). Pattern from those builds: Stage-1-style conformance + a live demo + a tight <2 min video decide; polish is ~20% of the score in every arena we have entered.

## 3. Twist / differentiator (written before build)

**Concept: "Warung Kopi Sore" + "Ojek Kilat" — two peer agentic websites, not one.**

1. **Two live peer sites that call each other.** Site 1 is an Indonesian coffee shop (warung kopi) with a real menu, cart, and demo checkout. Site 2 is a delivery courier with live fee quotes, availability, and booking. The coffee assistant delegates delivery to the courier network through the spec's peer protocol (manifest fetch → exact-name match → visitor consent card → peer runs in the caller's browser on the caller's key). The courier can ask the coffee site for order status back. This is the spec's headline feature (Tenet: peer loading) and the hardest part — most entries will ship a single site and skip it.
2. **Real small-business problem, real audience.** A warung kopi cannot afford a closed-platform chatbot; an open agentic website lets ANY customer's agent order, ask about allergens, and arrange delivery — no platform lock-in, no per-call fee to the shop (BYOK: the visitor pays for their own model calls). Prices in IDR, Indonesian menu names, English submission materials.
3. **Confirmation-gated irreversible actions + receipts.** Placing an order and booking a delivery both open a review dialog (items, total, name, fulfillment) BEFORE running, and return a receipt with an order/delivery number. Unknown outcomes are reported as unknown, never retried silently (spec §3.1/§5).
4. **Original runtime, spec-shaped.** The spec (§1) explicitly allows alternate implementations: "An implementation MAY use different internal libraries or agent frameworks and it conforms when it produces and consumes the same public artifacts and observable behaviors." Our runtime is a small original implementation (parse/validate, agent loop, BYOK, consent, budgets, receipts) that produces byte-shape-compatible public artifacts (manifest, network JSON, links.json, .well-known, bridge). See §5-W1 for the risk this carries and its coverage.

## 4. Weaknesses + how each is covered

- **W1 — Original runtime vs the reference runtime (Stage 1 conformance risk).** A judge (or automated Stage 1 check) may expect the reference runtime's artifacts. Coverage: mirror the reference's public artifact shapes exactly (agent-manifest.json fields, network JSON schema, links.json, agent-mcp.json, .well-known/nsdeploy*.json, bridge/); implement every §3.1 minimum runtime behavior; self-test the §6 interop checklist locally on two origins (two local ports); document any deviation in the README. The runtime is original code — it was NOT copied from the spec repo.
- **W2 — No live LLM key for judges.** BYOK means a judge without a key cannot chat. Coverage: (a) the shop works fully WITHOUT the assistant (menu/cart/checkout are plain HTML/JS); (b) the assistant panel explains key setup with sample queries and shows a clear setup error without a key (spec §4: "a missing key MUST stop the model call with a clear setup error"); (c) the demo video shows the assistant working with a real key.
- **W3 — Two-origin peer demo needs two public deployments.** Coverage: deploy both sites as two separate Netlify sites (free account exists); CORS via headers; if the second deploy fails, same-origin peer still works (spec §3.4 allows co-bundled networks) — fallback documented in SUBMIT-PREP.md.
- **W4 — Only 3 paid places, field size unknown.** Coverage: build to a top-3 bar — complete product experience, peer calling working, tight video, honest live-vs-mocked note.
- **W5 — Ivan-owned steps pile at the end (Devpost register + submit + YouTube upload).** Coverage: T-72j/T-48j/T-24j schedule in STRATEGY.md §Kemasan; every Ivan step dated ≥24h before deadline; submit-prep written now, not at deadline.
- **W6 — Spec is a draft (MVP 0.3) and "actively evolving".** Coverage: pin to the spec as of Submission Period start (MVP 0.3, 18 Nov 2026); re-read the spec before submit; if the repo moves, note the pinned version in the README.

## 5. Duplicate screen (bounty-duplicate-screen artefact)

```
DUPLICATE SCREEN — Cognizant Open Agentic Web Challenge — Warung Kopi Sore + Ojek Kilat
- Step 1 disclosed search: no prior edition exists; Devpost gallery unpublished (checked 9 Dec 2026);
  spec repo examples (pizza/guesthouse/harbor) are the tutorial baseline, not prior submissions.
- Step 2 repo fix check: n/a (hackathon build, not a vulnerability). Spec repo read as text only.
- Step 3 audit check: n/a.
- Step 4 obviousness: first-check? NO — the concept is not "agentify the tutorial pizza site".
  It is a two-site peer-delivery network, which no repo example does.
- Step 5 novelty sentence: "A warung kopi whose assistant delegates delivery to a separate
  courier agent site over the peer protocol — with visitor consent and a confirmation-gated
  booking — instead of a single-site tutorial clone."
- Step 6 heat: field unknown (gallery unpublished); 118 repo forks; 3 cash places; spec is new
  (repo created 4 Nov 2026) — freshness is the arena.
- Freshness: challenge launched 12 Nov 2026 (<30 days old at gate time) — YES.
- Ledger check: grep cognizant|beldex|agentic in ~/workspace/research_notes/duplicate-ledger.md
  (463 lines) = 0 rows, 9 Dec 2026. No prior Ivan submission to this challenge.
- DECISION: GO.
```

## 6. Security note (execution-risk check, 9 Dec 2026)

The spec repo was cloned for reference. A runtime execution-risk check flagged its content:
the repo's scripts/runtime can run code during ordinary processing. Therefore NO file from
`spec-repo/` is copied, run, installed, built, tested, imported, loaded, or sourced — no
`build_network.mjs`, no `serve_site.mjs`, no `check_partner.mjs`, no `runtime/` copy, no
`git` commands inside it. The repo is read-only reference (plain-text reads of the spec,
SKILL.md, and example JSON files). All site code, the runtime, the network JSON, and the
tests in this workdir are original work authored for this entry, shaped to match the public
artifact formats read from the spec. This constraint is the reason for W1 and its coverage.
