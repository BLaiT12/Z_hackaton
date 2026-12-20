# VeilSeal research and product decision

Research snapshot: 20 December 2026. This is a rapid, source-linked decision record for the Build Weekend submission. Competitor claims below come from their public READMEs; they have not all been independently run.

## Event facts and judging target

The official [event site](https://buildz.cash/) places this project in Records & Verification. Judges score Functionality (30%), Use of Zcash (25%), Usefulness and creativity (20%), Privacy and security (15%), and Code and documentation (10%). The [submission form](https://buildz.cash/submit) requires a Telegram video link, public GitHub repository, and exact full commit; its stated deadline is 23:59 Astana time (UTC+5) on 20 December 2026. A three-minute-or-shorter video must show a working scenario and Zcash functionality.

NU8 activated on Testnet at height 4,726,000. The consensus branch ID is `0x42E13092`; wallets must update transaction construction for the new branch ([Zcash Foundation](https://zfnd.org/nu8-update/), [ZIP 280](https://zips.z.cash/zip-0280)). This is directly relevant to the transaction failures observed during this build: one Testnet faucet's PoW completed, but its attempted payout was rejected with “incorrect consensus branch id.” Another faucet reported a receipt at height 4,758,366, while the configured endpoint was at 4,766,175 and its viewing-key scan found nothing. No VeilSeal transaction is claimed as mined.

## Competitor README review

| Project | What its README says works | Difference from VeilSeal | Evidence limit |
|---|---|---|---|
| [SealScore](https://github.com/mansurkenma54/sealscore) | Live and sandbox demos; README says real Testnet records support sealed olympiad entries, judging and result verification. | Competition and scoring workflow for institutions. | Claims are documented with example receipts and a live URL; not rerun here. |
| [Qalyp Proof](https://github.com/gennadiy0041/zcash-build-weekend-kz) | README includes real Testnet receipts for sealed procurement bids and independent CLI verification. | Deadline-bound supplier bidding. | README says demo records are real; not rerun here. |
| [LedgerProof Z](https://github.com/makkentoshi/ledgerproof-z) | README says testnet viewing-key records can be checked against CSV reports and includes evaluation cases. | Treasury reconciliation and spend auditing. | README supplies commands and example transactions; not rerun here. |
| [Z-Swarm](https://github.com/Bagration-lab/z-swarm) | README says signed device journals and Merkle roots are anchored by a real Testnet transaction. | Machine/device command provenance. | README links a demo and chain record; not rerun here. |
| [ShieldedBounty](https://github.com/FlyingStraus/shieldedbounty) | README describes GHSA-memo deposits, refunds, and versioned bounty rules. | Public bug-bounty accounting. | README was read; transaction path was not independently run. |
| [ZSeal](https://github.com/adilzhandev/zcash-project) | README reports Testnet issuance, revocation, read-back, and restart recovery. | School certificate issuance and revocation. | README supplies txids and heights; not rerun here. |

The closest competition is not another generic file hash. Several submissions already provide real chain receipts and independently verifiable CLI checks. VeilSeal's defensible distinction is selective disclosure for everyday handovers: prove chosen contract fields and photo tiles while showing which portions remain hidden. That distinction is only valuable if the on-chain anchor works; the current hosted sample is simulated.

## User pain and transferable patterns

- A published Zcash Community Forum discussion of wallet onboarding describes users abandoning after unexpected sync waits, delayed incoming transactions, and confusing send errors ([ZIP 314 discussion](https://forum.zcashcommunity.com/t/zip-314-privacy-upgrades-to-the-zcash-light-client-protocol/38868)). VeilSeal must label pending, confirmed, and failed states plainly and must not imply an endpoint check is a payment receipt.
- Familiar product mechanics worth borrowing: a photo checklist for a handover; side-by-side image comparison; a share link that reveals only selected pages/fields; a receipt that can be checked offline. These are product patterns, not evidence that Zcash proves the underlying scene or authorship.
- A chain timestamp establishes inclusion by a block, not truth, identity, ownership, or completeness. A verifier must display the hidden-field/tile count and warn that omitted context can change interpretation.

## What past hackathons rewarded

- ZecHub Hackathon 3.0's published review criteria were how well the project works, meaningful Zcash use, completeness, originality, ecosystem impact, documentation, and ease of testing. The announced winners included a live Zcash ecosystem explorer, a private Zcash login flow, a trust-minimized poker product, threshold signing, and a watch-only wallet ([winner announcement](https://forum.zcashcommunity.com/t/zechub-hackathon-3-0-is-live/55831)). The lesson for VeilSeal is to show a complete user flow and real Zcash behavior rather than add another layer of cryptography without a working anchor.
- ZECATHON's event archive confirms a multi-track, month-long Zcash privacy hackathon, but the material found in this short research pass did not establish a complete primary-source list of winners and scoring reasons ([event archive](https://thezecathon.com/)). No winner-specific claim is made here.

## Idea funnel

Scores are rough 0–5 estimates in this timebox, ordered Functionality / Zcash fit / usefulness-creativity / privacy-security / code-docs. Weighted total uses the official percentages. The first three are deliberately obvious ideas.

| # | Candidate | F/U/C/P/D | Weighted /100 | Decision |
|---:|---|---:|---:|---|
| 1 | Whole-file timestamping | 4/3/2/3/4 | 64 | Obvious; no selective proof. |
| 2 | School certificate registry | 3/4/3/3/3 | 65 | Obvious; crowded by ZSeal. |
| 3 | Private sealed tender | 3/5/3/4/3 | 73 | Obvious; crowded by Qalyp Proof. |
| 4 | Rental move-in photo and terms, selectively disclosed | 3/4/4/4/3 | 72 | **Selected**; concrete non-crypto user story and partial proof. |
| 5 | Used-device resale condition handover | 3/4/4/4/3 | 72 | Strong finalist; similar primitives, less distinct demo. |
| 6 | Repair before/after evidence and agreed scope | 3/4/4/4/3 | 72 | Strong finalist; needs a trusted repair dispute process. |
| 7 | Delivery damage proof with hidden address | 3/4/4/4/3 | 72 | Strong finalist; more dependency on carrier workflows. |
| 8 | Selective proof of one receipt without exposing wallet history | 2/5/3/5/2 | 68 | Good Zcash fit, but overlaps LedgerProof Z. |
| 9 | Sealed prediction revealed after a date | 2/4/2/3/2 | 53 | Low everyday value. |
| 10 | Abuse evidence sealed for later disclosure | 2/4/4/5/2 | 67 | High stakes; unsafe to imply legal-grade proof. |
| 11 | Photo provenance against deepfake claims | 2/4/4/3/2 | 61 | Timestamp cannot authenticate capture or truth. |
| 12 | Partial ID/document disclosure | 2/4/4/4/2 | 64 | Useful but difficult to explain and secure quickly. |
| 13 | Shared custody/child handover log | 2/4/3/4/2 | 60 | Sensitive audience; safeguarding risk. |
| 14 | Warranty claim evidence packet | 3/4/4/4/3 | 72 | Strong intersection of receipt, photos, and repair terms. |
| 15 | Household inventory and insurance loss proof | 2/4/3/4/2 | 60 | Requires insurer acceptance that a prototype cannot supply. |

Ideas 4–7 and 14 combine records with dispute workflows, privacy, photos, or consumer commerce. The winner is 4 because a 20-second demo can show a private ID and photo regions hidden while visible terms still verify against one commitment. It cannot establish who took the picture or whether the scene is genuine.

### Three finalists under criticism

- **Cryptographer:** “A Merkle root cannot rescue a dishonest capture, and the signer label is not identity.” Answer: the UI and docs explicitly separate bytes, signatures, and real-world identity; the verifier warns about redacted context.
- **Wallet author:** “If you do not show a mined memo and an independent scan, you have not shown Zcash functionality.” Answer: agreed. The current lightwalletd check works, but the wallet path/faucet are blocked by a post-NU8 consensus mismatch. The hosted UI must remain clearly simulated until a mined record exists.
- **Everyday renter:** “Why should I make a wallet and pay just to photograph an apartment?” Answer: the prototype explores a private, portable evidence receipt; a practical product should support user-paid or sponsor-paid anchors and should not ask the renter to trust the VeilSeal server. That payment flow is not yet proven.

### Demo hook and largest risk

Hook: “I can prove the visible move-in terms and selected room tiles match what we sealed, while hiding the renter's ID and other photo areas.” The largest risk is that no live VeilSeal transaction is verified, so the central Zcash claim is currently only an adapter plus a simulated sample.

## Current judge estimate

An independent read-only pass estimated approximately 45/100: Functionality 2.5/5, Zcash 1/5, usefulness 3/5, privacy/security 2.5/5, code/docs 3/5. The highest-value improvement is a real shielded Testnet memo and a second, watch-only scan that matches the Merkle root. Current 17 passing automated tests include mocked payment/reorg cases, not an actual transaction. The app remains a prototype and has no external security audit.
