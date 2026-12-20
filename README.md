# VeilSeal

VeilSeal is an experimental local prototype for sealing evidence and deal terms into a salted Merkle commitment, selectively redacting fields or image tiles, and optionally anchoring the commitment in a Zcash Testnet memo.

The project is not audited and is not suitable for mainnet funds or legal evidence workflows. A blockchain timestamp proves that a commitment was included by a block; it does not prove that the submitted evidence is truthful or authentic.

## 1. Team

- Tabayev Abylay — developer.
- Kuzhagaliev Nurali — developer.

Confirm that both names match the Luma registrations and confirm each person's role before submission.

## 2. Project Description

- **Problem:** People may need to show that selected terms or image regions were committed before a dispute without disclosing the entire document or photo.
- **Audience:** People documenting a handover, resale, receipt, or incident with another party.
- **How it works:** VeilSeal salts image tiles and structured fields, combines their hashes into a Merkle root, and can place a compact commitment in a shielded Zcash memo. A verifier checks disclosed fragments locally and warns about hidden context.
- **Prior work:** The team started the project before the event. One of the two listed developers authored the initial implementation; confirm the individual attribution and earlier AI use before submission. This continuation fixed a wallet SDK configuration bug, added/updated documentation and the Testnet check command, and corrected the UI's Testnet status wording.
- **Code reuse and AI:** Dependencies are listed in `package.json`. Codex assisted with the continuation changes. The team must state whether AI assisted with the pre-existing implementation.
- **Product research:** [RESEARCH.md](RESEARCH.md) records competitor README claims, candidate ideas, the selection rationale, judge objections, and the limits of current Testnet evidence.

## 3. Zcash Integration

- The app builds ZIP-321 payment requests and has a Zcash Testnet adapter using `@zcashlabs/zcash.js` and a lightwalletd compatibility wrapper.
- The simulated demo does not broadcast a transaction. The included example bundles are simulated and must not be described as mined on Zcash.
- In a real shielded transaction, memo and payment details are not public on-chain. A case viewing key, when disclosed to a verifier, reveals the data available to that key. The local server can see case contents submitted to it; this is not end-to-end secrecy from the server.
- Read-only Testnet endpoint and wallet scans work with Node 24.22.1. The local wallet currently reports a zero TAZ balance. No VeilSeal payment or mined example is included.
- The configured endpoint reports lightwalletd `v0.7.0`. One faucet claim was rejected for an incorrect NU8 consensus branch ID. A second faucet reported a confirmed txid at height 4,758,366, but the configured endpoint's viewing-key scan through tip 4,766,175 found no record. Treat that faucet result as stale or from a divergent chain, not as a verified payment.

## 4. Installation

- **Prerequisites:** Node.js `^22.23.4`, `^24.22.1`, or `>=26.12.1`; npm.
- **Dependencies:** Installed with `npm install` from the lockfile. The primary Zcash SDK is `@zcashlabs/zcash.js` 2.0.1.
- **Installation steps:** Run `npm install` in the repository root.

Use Node `^22.23.4`, `^24.22.1`, or `>=26.12.1`. Node 24.13.0 triggers the SDK's CVE-2026-111497 warning. The typecheck, automated suite, Testnet endpoint check, and read-only wallet scan were rerun under Node 24.22.1.

## 5. Running the Project

- **Configuration:** Defaults to local-only binding at `127.0.0.1:8790`, Testnet mode, and `https://testnet.zec.rocks:443`. Optional variables are documented below. The npm scripts do not load `.env` automatically.
- **Commands:** `npm start` starts the app; open `http://127.0.0.1:8790`. `npm run testnet:check` makes a read-only public server-info and tip request without reading a wallet or viewing key.
- **Judge demo:** The default case is simulated and clearly labeled. It needs no wallet or coins and is not an on-chain proof.

### Vercel demo

- Live demo: https://zhackaton.vercel.app/
- Vercel uses the Hono entry point at `src/index.ts` and runs the sample app in read-only mode.
- The sample demo and local browser verifier are available. Case creation, signing through the server, wallet operations, and chain-scanning POST routes return `403` on the hosted deployment.
- The hosted demo must not be used with private evidence. It has no durable case database; the preloaded sample is regenerated in the function's temporary `/tmp` storage.
- The GitHub `main` branch deploys automatically to the project above. No environment variables are required for the read-only demo.

## 6. Testing

- `npm run typecheck` — passed under Node 24.22.1.
- `npm test` — 17 tests passed under Node 24.22.1, including salted Merkle redaction, exported JSON roundtrip, byte tampering, tile swaps, signature forgery, replay, URI/memo bounds, mocked payment amount/confirmation/reorg checks, wallet confirmation-policy alignment, oversized request rejection, no-store asset/API headers, chain-amount bounds, and hosted-demo read-only enforcement.
- Manual browser check — the demo loaded; pixel tampering, deposit alteration, and signature forgery each changed the verdict to `TAMPERED / REJECTED`; restore returned it to `VERIFIED`. The Testnet status text was also checked in English, Russian, and Kazakh.
- `npm run testnet:check` — passed as a read-only public endpoint check. `npm run wallet -- status` also synchronized the local wallet and reported zero balance. Neither check verifies payment broadcast or a mined VeilSeal memo.

## 7. Project Limitations

- No real mined Testnet bundle or live on-chain receipt is included. The current examples are simulated.
- The endpoint and read-only wallet scan work under a patched Node version. Payment broadcast and independent verification of a VeilSeal memo remain unverified. See the faucet and stale-chain result in section 3.
- The local wallet mnemonic is written unencrypted to `.data/wallet.json`; do not use it for mainnet funds.
- The current chain verifier and transaction path have not been independently audited. Do not claim an audited single-output disclosure proof.
- API request bodies are capped at 16 MiB; case creation limits the field and tile counts. This reduces oversized input risk but is not a full hostile-network hardening review.
- A commitment proves bytes were committed by a block, not that a photo is genuine, a statement is true, authorship is established, or ownership is legally valid.
- The browser sends case data to the local backend. The app is not hardened for public hosting or multiple untrusted users.

## Supplementary setup instructions

### Requirements

- Node.js versions listed in section 4
- npm
- Internet access for optional Zcash Testnet operations through `https://testnet.zec.rocks:443`

## Run locally

```powershell
npm install
npm start
```

Open `http://127.0.0.1:8790`. The app starts with a clearly labeled simulated sandbox case; this mode does not broadcast a transaction and does not require a wallet or testnet coins.

For development with automatic restart, run `npm run dev`.

## Try the sandbox verifier

The example bundles are simulated examples, not mined Zcash transactions. Verify one offline with:

```powershell
npm run verify -- examples/sandbox-rental-redacted.veilproof.json
```

The CLI reports the simulated chain status explicitly. Offline verification checks the bundle's Merkle data and signatures; it does not check a blockchain transaction.

For a public endpoint connectivity check that does not load wallet material:

```powershell
npm run testnet:check
```

## Optional Testnet wallet

To create a local testnet wallet and ZIP-32 receiving address:

```powershell
npm run setup
```

This connects to the configured lightwalletd service. The generated mnemonic is stored **unencrypted** at `.data/wallet.json`. Keep this file private and back it up only if you understand the risks. `.data/` is git-ignored, but that does not encrypt the file or protect it from other programs running under your account. Never use this wallet for mainnet funds.

To inspect the relay wallet status, start the server and use the Cases page, or query `GET /api/wallet/status`. Creating a case in Testnet mode generates a ZIP-321 request and isolated account address; it does not itself send a payment. A payment must be made separately by the user. Confirm the recipient address and amount before paying.

To scan records for the local wallet without printing its viewing key:

```powershell
npm run wallet -- scan [fromHeight]
```

To independently scan a viewing key from a height:

```powershell
npm run verify -- --ufvk <testnet-viewing-key> --from-height <height>
```

To verify a bundle against the live testnet, use `--live`:

```powershell
npm run verify -- examples/<bundle>.veilproof.json --live
```

Only use live verification with a bundle whose viewing key and memo are intended for Testnet. The CLI contacts the configured lightwalletd endpoint. `LIGHTWALLETD_URL` can be set in the environment to use another compatible endpoint.

## Features in this prototype

- Local web app in English, Russian, and Kazakh.
- Browser-side evidence image tiling, salted field and tile commitments, selective redaction, and `.veilproof.json` export.
- Ed25519 party signatures and counter-signature workflow.
- Local bundle verifier and optional live Testnet scanner.
- ZIP-321 payment request and QR generation for cases.
- Ghost overlay for comparing before and after images.
- Simulated sample case and attack demonstration.

## Important limitations

- The checked-in examples are simulated. No real mined Testnet transaction is claimed by those files.
- Testnet connectivity, wallet setup, payment broadcast, and live verification depend on the external lightwalletd service and have not been established by the examples.
- Wallet mnemonic data is stored as plaintext in `.data/wallet.json`; this is not secure key storage.
- Testnet case addresses and viewing keys are not a production payment or custody design. Review the code and verify any payment independently before sending test coins.
- A transaction memo commitment does not establish who created the evidence, whether a photo depicts reality, or whether hidden fields contain exceptions. Review the disclosed and redacted coverage.
- Browser signing keys are local to the browser workflow and do not provide identity verification or durable key backup.
- The local service binds to `127.0.0.1` by default and uses a local store. It has not been hardened for public case creation or multiple untrusted users. The Vercel entry point blocks case-writing and chain-operation POST routes.
- Mainnet use, production security, legal admissibility, and unaudited cryptographic claims are out of scope.

## 8. Demo

- Application: [https://zhackaton.vercel.app/](https://zhackaton.vercel.app/) (read-only simulated judge demo)
- Video: `[add the Telegram Submission post URL after recording and posting the demo]`
- The hosted sample is simulated and is not a Testnet receipt. Do not describe it as an on-chain proof.

## Development commands

```powershell
npm run typecheck
npm test
```

The test suite is Vitest based. Review the current implementation and limitations before relying on any result.

## Manual sandbox checklist

1. Start the app and confirm the demo page shows the `SIMULATED` status.
2. Hide a tile and a field, export the redacted bundle, then open it in the Independent Verifier tab.
3. Confirm the verifier reports the Merkle bundle as valid and keeps the simulated chain status explicit.
4. In the demo's Tamper Lab, alter a tile or field and confirm the cryptographic verdict changes; restore the authentic bundle afterward.
5. Responsive viewport checks were run at 390, 768, and 1440 px. The page stayed within the viewport and the lab layout changed to one, two, and three columns respectively.

The local app's simulated create and full-bundle verification flow was exercised. A redacted demo bundle was loaded in the in-app verifier and reported `CRYPTO VERIFIED`, with hidden-field and tile counts shown. The JSON file serialization, schema parse, and offline verification roundtrip passed in the automated suite and CLI. A browser download/file-picker roundtrip remains unverified because the Chrome automation extension does not have access to local files.

## Configuration

The app reads these optional environment variables:

| Variable | Default | Purpose |
|---|---|---|
| `ZCASH_NETWORK` | `testnet` | Network configuration; use Testnet for this prototype. |
| `LIGHTWALLETD_URL` | `https://testnet.zec.rocks:443` | Lightwalletd endpoint. |
| `HOST` | `127.0.0.1` | Local server bind address. |
| `PORT` | `8790` | HTTP port. |
| `VEILSEAL_DATA_DIR` | `.data` | Local case and wallet data directory. |
| `VEILSEAL_MODE` | `auto` | Optional relay/demo behavior. |

Set variables in the process environment before starting the app. In PowerShell, for example: `$env:PORT = '8791'; npm start`. `.env.example` is a reference template; the npm scripts do not load `.env` automatically. Do not commit `.env`, wallet files, mnemonics, viewing keys, or other secrets.

## API

- `GET /api/health`
- `GET /api/demo`
- `GET /api/cases` and `GET /api/cases/{id}`
- `POST /api/cases`
- `POST /api/cases/{id}/countersign`
- `GET /api/wallet/status`
- `POST /api/cases/{id}/redact`
- `POST /api/cases/{id}/broadcast-relay`
- `POST /api/cases/{id}/sync-chain`
- `POST /api/verify-bundle`
- `POST /api/verify-chain`

The server is intended for local demonstration. Its APIs do not make the server a trusted source of chain truth; use the independent CLI verifier for checks outside the app.
