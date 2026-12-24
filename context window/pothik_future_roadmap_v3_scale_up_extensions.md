# Pothik — Adaptive Hill & Local Travel Companion | Future Roadmap (V3 Scale-Up Extensions)

**Team:** CHRONEMICS'
**GitHub Repo:** https://github.com/bratinbardhan/Pothik.git
**Live Deployment:** https://pothik-planner.vercel.app

This document defines long-term **V3 scale-up and ecosystem features** intentionally scoped outside both the V1.5 production baseline (Log #00–#82) and the V2 research-backed engineering slices (`V2.1`–`V2.6`). Coding agents must NOT implement these items during V2 micro-slices unless explicitly instructed.

---

## 1. High-Margin Travel Fintech & RBI-Compliant Trip EMI (LSP Model)
Grounded in the ecosystem research finding that sustainable travel platforms monetize via high-margin fintech rather than high-churn AI subscriptions:
* **Trip-Linked EMI Calculator:** Inside `03 Budget & Split`, allow students and families to preview 3-, 6-, or 9-month installment plans based on their exact INR per-person or group budget.
* **Regulatory & Partner Architecture:** Built strictly as a **Lending Service Provider (LSP)** integration layer connecting to RBI-registered NBFCs/banks via secure APIs—never storing raw sensitive financial credentials locally.
* **Embedded Disruption Protection:** Parametric monsoon/landslide delay micro-cover and transparent escrow disbursement directly toward verified stays or cabs.

---

## 2. Verified Regional Driver, Homestay & Border-Handoff Network
* Direct onboarding portal for verified North Bengal (`WB`) and Sikkim (`SK`) drivers and homestay hosts with transparent INR rate cards, vehicle ground-clearance badges, and live availability.
* **One-Click Border-Handoff Pairing:** Pair a `WB` cab to Rangpo/Melli with a pre-assigned `SK` cab for Gangtok/North Sikkim without requiring a full global GDS/OTA booking stack.
* **ONDC / Beckn Protocol Alignment:** Explore open-network regional mobility discovery as local supply digitizes.

---

## 3. Crowdsourced Live Hill-Road, Landslide & Washroom Telemetry
* Real-time, timestamp-decaying traveler reports for landslides, heavy fog, and traffic bottlenecks along NH-10, NH-110, Rohini, Pankhabari, and Mirik corridors.
* Verified photo-evidenced cleanliness, water-availability, and accessibility ratings for highway rest stops and public washrooms.

---

## 4. Assisted Digital Sikkim Permit Filing & Automated Claim Packets
* Assisted pre-departure validation and submission for Sikkim Protected Area Permits (Tsomgo, Nathula, North Sikkim) via registered partner operators.
* **Claim Evidence Packet Builder:** Auto-compile timestamped Open-Meteo weather logs, official corridor closure advisories, and itemized receipts into a single PDF packet for travel insurance or operator refund claims.

---

## 5. Native Mobile Packaging & Dead-Zone GSM SMS SOS Fallback
* Package the installable PWA into native Android/iOS builds (Capacitor) to enable background GPS tracking during active SOS events and lock-screen Live Activities (Android ProgressStyle / iOS Dynamic Island).
* **Compressed GSM SMS SOS Fallback:** Transmit compressed GPS coordinates and room status over standard cellular SMS when mobile data is completely unavailable in deep Himalayan valleys.
* **On-Device Small Language Models (SLMs):** Integrate offline local-script medical, allergen, and driver address cards powered by on-device SLMs (Gemini Nano / Gemma) when browser/device support matures.