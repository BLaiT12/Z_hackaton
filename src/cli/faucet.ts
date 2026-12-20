import { loadLocalWallet } from './setup.ts';

const FAUCET_URL = 'https://faucet.testnet.valargroup.dev';

async function main() {
  const wallet = loadLocalWallet();
  const address = process.argv[2] || wallet?.relayAddress;
  if (!address) {
    console.error('No wallet found. Run `npm run setup` first or pass an address.');
    process.exit(1);
  }

  console.log('Checking faucet status at', FAUCET_URL);
  const stRes = await fetch(`${FAUCET_URL}/api/status`);
  const st = (await stRes.json()) as Record<string, unknown>;
  console.log('Faucet status:', {
    ready: st.ready,
    payout: st.payout,
    chainHeight: st.chainHeight,
    capRemaining: st.capRemaining,
  });

  if (!st.ready) {
    console.error('Faucet is not ready:', st.reason);
    process.exit(1);
  }

  console.log('Requesting TAZ for:', address);
  const claimRes = await fetch(`${FAUCET_URL}/api/claim`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ address }),
  });
  const body = (await claimRes.json().catch(() => ({}))) as Record<string, unknown>;
  console.log('HTTP', claimRes.status, body);

  if (claimRes.status !== 202 || typeof body.id !== 'string') {
    process.exit(1);
  }

  const claimId = body.id;
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const poll = await fetch(`${FAUCET_URL}/api/claim/${encodeURIComponent(claimId)}`);
    const c = (await poll.json()) as Record<string, unknown>;
    console.log(`[poll ${i + 1}] status=${c.status} txid=${c.txid ?? '-'} msg=${c.message ?? ''}`);
    if (c.status === 'sent' || c.status === 'failed' || c.status === 'review') {
      break;
    }
  }
}

main().catch((err) => {
  console.error('Faucet request failed:', err);
  process.exit(1);
});
