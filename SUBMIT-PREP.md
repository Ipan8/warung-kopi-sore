# SUBMIT PREP — Cognizant Open Agentic Web Challenge
Deadline: **11 Jan 2027 23:00 WIB** (11 Jan 2027 08:00 PT). Submit target: **10 Jan 2027**.
Devpost: https://cognizant-agenticweb.devpost.com/ — registration + submit are Ivan's steps (account ipan888).

## Submission fields (draft text in DRAFT-SUBMISSION.md)
- Title: **Warung Kopi Sore — an open agentic coffee shop (with Ojek Kilat courier)**
- Live URLs (TO FILL after deploy):
  - Coffee shop: `https://<kopi-netlify>.netlify.app/` (must contain agent-manifest.json + warung_kopi.network.json + runtime + assistant UI + BYOK settings)
  - Courier peer: `https://<kilat-netlify>.netlify.app/` (must contain agent-manifest.json + ojek_kilat.network.json)
- Video: YouTube public, <2 min (Ivan uploads; file recorded by Suneo — see demo-video/VIDEO-SCRIPT.md)
- Screenshots: desktop + 360px of both sites (in verify-2026-12-09/)
- Repo: https://github.com/Ipan8/warung-kopi-sore (public; Ivan creates, Suneo pushes via snapshot)

## Deploy procedure (Suneo, before T-72j)
1. Deploy `kopi/` as Netlify site 1 and `kilat/` as Netlify site 2 (free account garasigerobak@gmail.com, team Garasi Gerobak). `_headers` in each folder already sets CORS `*` on public files.
2. Swap peer origins (local → public) in BOTH sites:
   - `kopi/`: `warung_kopi.network.json` (peer URL in `tools` + `link_labels`), `links.json`, `agent-manifest.json` (`allowed_peers`)
   - `kilat/`: `ojek_kilat.network.json`, `links.json`, `agent-manifest.json` (`allowed_peers`)
   - Replace `http://127.0.0.1:8082` → kilat public origin; `http://127.0.0.1:8081` → kopi public origin.
3. Re-run FULL verify (`node verify-2026-12-09/verify.mjs`) against the PUBLIC URLs (edit the KOPI/KILAT constants in verify.mjs first) — a deploy without re-verification is not a clean pass.
4. Confirm from outside the VM: both live URLs HTTP 200 (curl + browser), manifest/network JSON fetchable with CORS `*`.

## Checklist (hackathon-submit-checklist)
### T-72j — 8 Jan 2027 23:00 WIB: KEMASAN SELESAI
- [ ] Video demo recorded (<2 min, first frame = product running) — file in demo-video/
- [ ] README final (no "in progress" / "coming soon") — README.md
- [ ] Live URLs HTTP 200 from VM AND outside — both sites
- [ ] Screenshots from live product (desktop + 360px) — verify dir
- [x] Build QC-clean locally (verify-result.json CLEAN — 9 Dec 2026, pending Round 3 result)
- [x] Strategy + gate receipt written before build
### T-48j — 9 Jan 2027 23:00 WIB: VERIFIKASI
- [ ] QC clean pass on PUBLIC URLs (verify-result.json CLEAN + evidence dir)
- [ ] Shadow judge (vision) run, score per criterion recorded in SHADOW-JUDGE.md
- [ ] All Ivan steps listed with due dates ≥24h before deadline (ivan-steps.json)
- [ ] Live-vs-mocked note written in submission (DRAFT-SUBMISSION.md)
### T-24j — 10 Jan 2027 23:00 WIB: LANGKAH IVAN SELESAI
- [ ] Public GitHub repo created (Ivan) + code pushed (Suneo)
- [ ] Demo video on YouTube, public (Ivan uploads)
- [ ] Devpost registered (Ivan, account ipan888)
### Submit — 10 Jan 2027 (≥24h before deadline)
- [ ] Submit on Devpost with live URLs + video + screenshots (Ivan)
- [ ] Verify submitted links open to the CURRENT deploy (not a stale one)

## Known limits (stated honestly in the submission)
- Original minimal runtime, not the reference runtime (spec §1 allows alternate implementations; public artifacts are shape-compatible).
- Assistant needs a visitor key (BYOK); without one it stops with a clear setup error. The shop works without the assistant.
- Orders/deliveries are demos in page memory; no payment, no real courier.
- No public MCP facade (static bundle); grounded capability is via registered local site actions, which the spec accepts as the §6 alternative to MCP.
- Peer booking confirmation happens on the courier's own page (bridge write-window), not inside the coffee chat.
