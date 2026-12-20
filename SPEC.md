# VeilSeal Specification (`SPEC.md`)

## 1. Goal
Build a working, judge-ready prototype for **Zcash Build Weekend 2026 — Category III: Records & Verification** (`buildz.cash`).

**One-sentence pitch:** VeilSeal lets parties seal deal terms and evidence, selectively disclose fragments, and optionally anchor the commitment in a shielded Zcash memo.

## 2. Why Zcash (vs. Database / Public Chain)
- **Why not a centralized database?** A database operator can alter records or backdate timestamps. In VeilSeal, a standalone CLI (`npm run verify`) and pure-client verifier check the evidence bundle directly against Zcash blocks via `lightwalletd` without contacting our server.
- **Why not Bitcoin / Ethereum / USDT?** Public blockchains expose sender/recipient links, deposit amounts, deal frequency, and wallet balances. VeilSeal is designed to put commitments in shielded Zcash memos. The current adapter uses a case viewing key to scan that account's visible outputs and match a memo and amount. This exposes the outputs available to that key and is **not** a selective single-output disclosure proof. The prototype does not claim such a proof.

## 3. Acceptance Criteria
1. **Real Zcash Testnet Integration:**
   - Connects to `https://testnet.zec.rocks:443` via `@zcashlabs/zcash.js@2.0.1` (with `lightwalletd` protocol compatibility wrapper).
   - The read-only connection to `https://testnet.zec.rocks:443`, lightwalletd metadata/tip lookup, ZIP-32 account derivation, and local viewing-key wallet scan are verified. No VeilSeal live payment has been verified.
   - A Testnet scan can match outputs visible to a case UFVK by memo, amount, and optionally txid. It does not prove selective disclosure of one output, and this live payment flow remains unverified.
   - The shipped `examples/` bundles are simulated. No real, mined example bundle is currently included.
2. **Selective Redaction Merkle Engine (Images + Structured Fields):**
   - Splits uploaded evidence images into an $N \times M$ grid of raw RGBA/PNG tiles (default $4 \times 4 = 16$ tiles) and structured terms into typed fields.
   - Each leaf gets an independent 256-bit random salt (`crypto.getRandomValues(32)`), preventing brute-force guessing of small fields ("Yes", "150000") or solid-color tiles.
   - Redacting a tile or field replaces its content + salt with `leafHash` (32 bytes) in the exported `.veilproof.json` bundle: the verifier recomputes the exact same Merkle root (`root`) and confirms every unredacted tile/field bit-for-bit without learning anything about hidden regions.
   - Honest context warning: UI explicitly counts hidden leaves and warns verifiers that omitted clauses/regions could contain exceptions.
3. **Mutual Counter-Sign & Ghost Overlay:**
   - Party A and Party B can sign the deal manifest with browser/local Ed25519 keys (`Counter-signed` vs `Unilateral claim` badge).
   - Built-in **Ghost Overlay** compares a before-photo against an after-photo using an interactive opacity slider & split curtain.
4. **Judge Mode & Attack Resistance:**
   - One-command local start (`npm start`) and a preloaded simulated judge case clearly labeled `SIMULATED`. A Vercel entry point serves that sample in read-only mode. No real Testnet case or mined receipt is currently included.
   - Automated Vitest suite covering: bit-flip tampering, tile swap/shift, replay across deals, short-payment / wrong-amount / wrong-memo rejection, unconfirmed vs confirmed block status, and oversized API request rejection.
5. **UI & Accessibility:**
   - Clean, responsive UI in English, Russian, and Kazakh (`EN / RU / KK`), checked at `390px`, `768px`, and `1440px`. The page stayed within the viewport; the lab grid used one, two, and three columns respectively. No screenshots are currently attached.

## 4. Architecture
- `src/protocol/` — Pure deterministic cryptography (no network, runs in Node & browser):
  - `canonical.ts`: Canonical JSON serialization & domain-separated hashing (`BLAKE2b` / `SHA-256`).
  - `merkle.ts`: Salted Merkle tree over image tiles (`RGBA`/PNG chunks) + structured deal fields + selective redaction bundle builder & verifier.
  - `signatures.ts`: Ed25519 keygen, manifest signing, dual-party counter-signature verification.
  - `zip321.ts`: ZIP-321 URI builder & parser.
  - `memo.ts`: Bounded 512-byte Zcash memo envelope (`VS1|...`) carrying `caseId`, `merkleRoot`, `partyFlags`, `dealTag`.
- `src/chain/` — Zcash network adapter (`@zcashlabs/zcash.js@2.0.1` + `testnet.zec.rocks:443`):
  - `lightwalletd-compat.ts`: Protocol revision alias (`v0.7.0` -> `v0.6.0`) for `zcash.js@2.0.1`.
  - `client.ts`: LightClient connection, block height/time queries, transaction lookup, watch-only & spending wallet helpers, and shielded output scanning with case-viewing-key decryption.
- `src/server/` — Hono HTTP server (`127.0.0.1:8790`) + SQLite/JSON local store for active cases, static frontend assets, ZIP-321 QR rendering, optional local testnet relay.
- `src/cli/` — Independent CLI tools (`setup.ts`, `faucet.ts`, `wallet.ts`, `verify.ts`).
- `public/` — Zero-bloat, modern responsive web UI (`EN / RU / KK`), pure WebCrypto/Canvas tile redaction & Ghost Overlay, zero third-party trackers.

## 5. Threat Model & Honest Boundaries
| Claim | Verified by | Trust Assumption / Limitation |
|---|---|---|
| Deal manifest & hidden photo existed by block $H$ | Zcash block inclusion + Merkle root in shielded memo | Relies on `lightwalletd` (or own Zebra/zecd node) for honest block headers; 1 confirmation is not deep finality |
| Unredacted photo tiles & contract fields match sealed commit | Salted SHA-256 Merkle verification against anchored root | Proof confirms bytes existed at block $H$, **not** that the camera wasn't pointed at an edited screen or fake scene |
| Redacted tiles/fields cannot be guessed | 256-bit per-leaf salt omitted when redacted | Safe against dictionary/brute-force guessing; *context omission* remains possible so verifier UI warns about hidden % |
| Presented party keys signed the initial state | Valid Ed25519 signatures over `manifestHash` | The app does not verify real-world identity or prove that independent people control the presented keys; browser keys are ephemeral unless backed up |
| Case-level payment/memo lookup | Case UFVK scan and expected memo/amount matching | Not a single-output proof; reveals all outputs available to the key and sends scan metadata to the lightwalletd operator. Testnet-only and unverified end to end. |

## 6. Verification status (2026-12-20)

- `npm run typecheck`: passed.
- `npm test`: 17 tests passed under Node 24.22.1, including request and chain amount bounds, wallet/transaction confirmation-policy alignment, exported JSON roundtrip, no-store asset/API headers, and hosted-demo read-only enforcement.
- `npm run testnet:check`: reached the configured Testnet endpoint and returned server metadata and tip without using a wallet key or sending a transaction.
- UI tamper controls for a pixel, deposit amount, and forged signature all changed the verdict to rejected; restore returned it to verified.
- Still required: a real mined Testnet case and independently verified memo, a browser download/file-picker roundtrip, and a live review of account scanning/payment broadcast. The JSON serialization, schema parsing, and offline verification passed in the automated suite and CLI. Responsive viewport dimensions were checked, but screenshots are not attached.
- The in-session code review was internal. An external security audit has not been completed.
