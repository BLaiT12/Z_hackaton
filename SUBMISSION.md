# VeilSeal submission prep

This is a private preparation note, not a submitted entry. Do not publish or submit it without replacing the owner-only placeholders and obtaining a real demo video.

## One-sentence pitch

VeilSeal lets two parties commit to deal terms and evidence in Zcash, then verify selected fragments while redacting other fields and photo tiles.

## Plain-language code walkthrough

1. The browser splits an image into tiles and makes salted hashes for the tiles and deal fields.
2. It combines those hashes into one Merkle root and signs the case manifest with Ed25519 keys.
3. The local server validates the submitted hashes and signatures and saves the case. In simulated mode it creates no blockchain transaction.
4. Redaction removes a field's value and salt or an image tile's bytes and salt, but keeps the leaf hash needed to recompute the same root.
5. The verifier checks the disclosed leaves, signatures, root, and memo. The public Testnet endpoint check passed; scanning and matching a real VeilSeal transaction/memo remain unverified.

## Three-minute recording outline

The event asks for a video of three minutes or less that shows a working flow and Zcash functionality. VeilSeal currently has no verified mined example. Do not present the sandbox as an on-chain demo. Record this outline only after deciding how to disclose that gap; if a genuine testnet receipt becomes available, show it in the final segment.

- **0:00–0:15 — Problem.** “A handover dispute may involve a photo and private terms. Sharing everything exposes unrelated details; sharing a plain hash does not let someone verify only selected parts.”
- **0:15–0:45 — Seal and redact.** Open the sandbox, hide the tenant ID and selected photo tiles, and point out the count and positions of hidden leaves.
- **0:45–1:15 — Verify.** Export the redacted bundle and verify it in the independent browser verifier. Show that the disclosed fragments reconstruct the same root. State clearly that this sample is simulated.
- **1:15–1:45 — Attack.** Change one pixel. Show `TAMPERED / REJECTED`, then restore the authentic sample and show `VERIFIED`.
- **1:45–2:20 — Zcash boundary.** A read-only check now confirms the configured lightwalletd endpoint and tip, but there is still no verified VeilSeal transaction. Do not present endpoint reachability as an on-chain receipt. If a real testnet case is independently confirmed later, show its txid, mined height, amount, and memo match without exposing the seed phrase. Otherwise say: “This build does not yet have a verified live VeilSeal receipt; the case shown here is simulated.”
- **2:20–2:50 — Limits.** Explain that the commitment does not prove the scene is genuine, the author’s identity, or the meaning of redacted context.
- **2:50–3:00 — Close.** Summarize the selective-disclosure goal and point to the root README for setup and tests.

## Ten likely judge questions

1. **Why use Zcash instead of a database?** A database can store a timestamp and hash, but a verifier still trusts the database operator. A verified Zcash block can provide an external inclusion time. The endpoint is reachable, but this prototype has not yet demonstrated a mined VeilSeal memo.
2. **What does a block timestamp prove?** That the commitment was included by that point, assuming the verifier accepts the chain data. It does not prove truth, authorship, or legal ownership.
3. **How does redaction preserve verification?** Each leaf has its own salt and hash. A redacted leaf retains the hash; disclosed leaves can be recomputed and checked against the same root.
4. **Why not hash the whole photo?** A whole-file hash cannot verify selected regions after other regions are withheld. Tiled leaves allow partial disclosure.
5. **Can a prover hide a damaging clause?** Yes. The verifier reports how many leaves and which positions are hidden, but context can still be omitted. Review the full document when the claim requires it.
6. **Do both signatures prove the real people agreed?** No. They show that the corresponding signing keys signed the manifest. The prototype does not verify real-world identity or securely back up browser keys.
7. **Are the included examples on Zcash?** No. Both shipped examples are explicitly simulated sandbox bundles.
8. **Has live Testnet been verified?** The public endpoint check succeeded, but no VeilSeal transaction was sent or verified. The `testnet:check` command checks endpoint metadata and tip only.
9. **Who can see the evidence?** The local backend receives and stores the case data. A shielded memo hides memo contents from public observers, but anyone given the case viewing key can see what that key reveals. The lightwalletd operator may observe connection metadata.
10. **Is this ready for real disputes or mainnet?** No. It is an unaudited local prototype with plaintext wallet storage, incomplete live Testnet evidence, and no public-hosting hardening.

## Form fields to prepare

The official form asks for the following. Personal fields are intentionally left for the owner; none were supplied in this task.

- Project demo: `[Telegram post URL for a video under 3 minutes]`
- Your name: `[registered name]`
- Email address: `[email registered on Luma]`
- Phone number: `[Kazakhstan +7 number]`
- University or organization: `[select the correct value]`
- Teammates: `[registered Luma emails, if any]`
- Project category: `Records & Verification (Category III)`
- Project challenge: `[select if applicable; do not guess]`
- Project GitHub: `[public repository URL judges can access]`
- Exact Git commit: `[full hash after the reviewed version is pushed]`

Do not put a private repository URL, wallet seed, viewing key, phone number, or email in the public README. The official site requires the demo post URL, a judge-accessible GitHub repository with a root README, and the exact commit to review.

## Audit status

### Checks completed

- `npm run typecheck` passed.
- `npm test` passed: 15 tests, including Merkle redaction, exported JSON roundtrip, pixel tampering, tile swaps, signature forgery, replay, URI/memo bounds, mocked payment/confirmation/reorg cases, oversized request rejection, no-store asset/API headers, and chain-amount bounds.
- `npm run verify -- examples/sandbox-rental-redacted.veilproof.json` reported `VERIFIED` and explicitly labeled the example `SIMULATED`.
- A simulated case was created in the browser and opened in the independent verifier. It reported `CRYPTO VERIFIED` and explicitly labeled the chain state simulated.
- The local UI loaded. Pixel tampering, deposit alteration, and signature forgery each returned `TAMPERED / REJECTED`; restore returned `VERIFIED`. The Testnet status label was checked in English, Russian, and Kazakh.
- Fixed the wallet setup CLI so importing its `loadLocalWallet` helper does not execute setup as a side effect.
- Fixed the top status pill so it describes Testnet as configured and checks as on-demand instead of claiming the chain is ready.
- An independent code review found that the SPEC overstated single-output privacy and that API input sizes were unbounded. The claims were corrected and API/body limits plus a rejection test were added.
- A judge-browser pass found that static assets lacked explicit cache prevention. Added `Cache-Control: no-store` for the HTML, JS, and CSS routes and a regression test.
- The follow-up audit found that case API responses could be cached and that chain expected amounts lacked a length bound. Added `no-store` to all API routes and a 16-digit maximum with regression coverage.
- Corrected SPEC to describe a simulated preloaded judge case and key signatures without claiming real-party identity verification. Clarified that only endpoint reachability, not transaction/memo scanning, has been verified.
- Fixed the JSON download helper to keep the generated object URL alive through the browser's download dispatch.
- Responsive layouts were checked at 390 px, 768 px, and 1440 px. The document stayed within each viewport and the lab grid showed one, two, and three columns respectively.
- A redacted demo bundle loaded in the in-app verifier and reported `CRYPTO VERIFIED`, including hidden field and tile counts. The actual download and file-picker roundtrip remains unchecked.
- Added a Vercel Hono entry point for a read-only public demo. It serves the simulated sample and browser verifier while returning `403` for case-writing and chain-operation POST routes; it uses temporary `/tmp` storage only for the bundled demo seed.

### Open blockers

- `npm run testnet:check` succeeded and returned the endpoint's vendor, protocol version, and testnet tip. This does not establish the payment/memo scan path.
- No real mined testnet bundle or txid has been verified or included.
- All three browser attack buttons and the requested responsive viewport sizes were manually exercised. The protocol's JSON serialization, schema parse, and offline verification roundtrip passed. Browser download/file-picker automation could not complete: Chrome's Codex extension lacks local-file access. Enabling that permission would widen extension access, so it was left unchanged.
- The installed Node 24.13.0 triggers the SDK's security warning. Use a patched supported Node version before repeating live chain work.
- Team names/roles, prior AI use, exact ownership of pre-existing code, video, public repository URL, and event form values require owner confirmation.
- The project is published to the public GitHub repository, but it has not been submitted to the event.
- The review performed here was an internal code review, not an external security audit or certification.
- The Vercel deployment still needs to be imported and completed in the authenticated Vercel account.

## Official event references

- README requirements and judging guidance: [Zcash Build Weekend](https://buildz.cash/)
- Current form fields: [Project submission form](https://buildz.cash/submit)
