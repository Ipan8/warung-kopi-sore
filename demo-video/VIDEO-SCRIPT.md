# DEMO VIDEO SCRIPT — Warung Kopi Sore + Ojek Kilat
Length: under 2 minutes (target 1:45). English voiceover, screen recording of
the LIVE sites (public URLs after deploy; local URLs only if deploy is not
ready — re-record on the public URLs before T-72j). No copyrighted music.
Captions: burned-in, synced, readable at 360px. Record with a real provider
key saved in the browser (BYOK) — no mock.

## Shots (0:00–1:45)

**0:00–0:08 — Hook (kopi homepage, desktop)**
VO: "A warung kopi with no app and no chatbot subscription. Its website IS the agent."
Show: homepage, menu, cart.

**0:08–0:30 — The shop works without AI (kopi site)**
VO: "Everything works with no AI at all. Real menu, real prices, a cart, and checkout."
Show: click "Add to order" on Es Kopi Susu Oat (x2), cart total Rp40.000. Scroll to
opening hours and address.

**0:30–0:55 — The assistant answers from real data (kopi assistant panel)**
VO: "Ask it anything — it answers only from the shop's own data."
Show: type "Which drinks are dairy-free?" → assistant reads the menu and answers
(Es Kopi Susu Oat, Kopi Tubruk, V60, Es Kopi Hitam, Es Teh Melati, Pisang Goreng).

**0:55–1:20 — Order + delivery across two sites (the core demo)**
VO: "Order for pickup — or let it ask the courier. Another website answers, after you agree."
Show: "Order them for pickup. My name is Dewi." → review dialog (items, total,
name) → Confirm → receipt WKS-1001.
Then: "How much would delivery to Prawirotaman cost?" → CONSENT CARD appears
(origin + request preview) → Allow → courier answers Rp10.000, about 20 minutes.
Show the trace panel: origin contacted, key never leaves the browser.

**1:20–1:35 — The peer side (kilat site)**
VO: "The courier is a whole second agent site. It can ask the coffee shop back."
Show: kilat homepage → quote form → book a delivery → receipt OKT-2001.
Quick cut: kilat assistant answering a status question.

**1:35–1:45 — Close (split screen, both sites)**
VO: "Two websites, one open protocol. No platform in the middle."
Show: both manifest files open (agent-manifest.json) + links on screen:
Warung Kopi Sore + Ojek Kilat + GitHub repo.

## VO full text (English, ~230 words — read at a calm pace)
"A warung kopi with no app and no chatbot subscription. Its website IS the agent.
Everything works with no AI at all. Real menu, real prices, a cart, and checkout.
Ask it anything — it answers only from the shop's own data.
Order for pickup — or let it ask the courier. Another website answers, after you agree.
The coffee is ordered. The courier quotes ten thousand rupiah, about twenty minutes.
The courier is a whole second agent site. It can ask the coffee shop back.
Two websites, one open protocol. No platform in the middle."

## Recording notes
- Resolution 1280x720 minimum; record the browser window only.
- First frame must show the product running (not a title slide).
- Use Gemini TTS voice 'Kore' for the voiceover (standing rule); Edge TTS is the backup.
- The key used for the recording is the builder's own test key — never shown on screen.
- After recording: verify duration <2:00, check the receipt numbers match what the video shows (WKS-1001 / OKT-2001 are the FIRST orders on a fresh page load — record in one clean session).
