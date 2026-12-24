# Pothik — Adaptive Hill & Local Travel Companion | Future Roadmap & Scalable Extensions

**Team:** CHRONEMICS' | **Event:** Vibe Code 1.0 | **GitHub Repo:** https://github.com/bratinbardhan/Pothik.git

Features intentionally scoped outside the 24-hour Vibe Code 1.0 MVP to protect core stability, but architected for seamless post-competition expansion.

---

## 1. Travel Micro-Lending & Trip EMI Module (With Proper Documentation & Compliance)
Many students, young professionals, and families postpone essential or aspirational trips due to upfront lump-sum costs (cab bookings, hotel advances, permits).
* **Trip-Linked EMI Calculator:** Directly inside Step 03 (Budget Estimator), users can toggle **"Split into Monthly EMIs"** to preview 3, 6, or 9-month installment plans based on their exact per-person or family trip budget.
* **KYC & Documentation Workflow:**
  * Digital identity & income verification (PAN, Aadhaar e-KYC, bank statement/salary slip upload, or student co-applicant/guardian verification).
  * Automated eligibility check and transparent disclosure of APR, processing fees, and repayment schedule before consent.
* **Regulatory & Partner Architecture:** Built strictly as a **Lending Service Provider (LSP)** integration layer connecting to RBI-registered NBFCs / banks via secure APIs—never storing raw sensitive financial credentials locally.
* **Direct Vendor Escrow Disbursement:** Approved trip credit can be disbursed directly toward verified stays, cabs, or travel packages to reduce misuse and lower default risk.

---

## 2. Offline Vector Map Tiles & Dead-Zone Mesh Sync
* Pre-downloadable regional map tile packs (Darjeeling, Sikkim, Dooars) via Service Workers / IndexedDB so full pan-and-zoom maps function in zero-signal mountain pockets.
* Queued offline SOS SMS fallback and delayed sync when cellular signal briefly returns.

---

## 3. Verified Local Driver, Homestay & Guide Marketplace
* Direct onboarding portal for verified North Bengal (`WB`) and Sikkim (`SK`) drivers and homestay hosts with transparent rate cards, vehicle ground-clearance badges, and live availability.
* One-click border-handoff booking (pairing a `WB` cab to Rangpo/Melli with a pre-assigned `SK` cab for Gangtok/North Sikkim).

---

## 4. Crowdsourced Live Hill-Road & Washroom Telemetry
* Real-time user-submitted landslide, fog, and traffic-jam reports along NH-10, NH-110, Rohini, and Mirik corridors with timestamp decay.
* Community cleanliness ratings and water-availability status updates for public washrooms and highway rest stops.

---

## 5. Automated Permit Filing & Native Mobile App
* Assisted digital submission for Sikkim Protected Area Permits (Tsomgo, Nathula, North Sikkim) via registered partner operators with document validation before departure.
* Packaging the PWA into native Android/iOS builds (Capacitor / React Native) for background GPS tracking during active SOS events and native push notifications even when the browser tab is closed.