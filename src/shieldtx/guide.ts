/**
 * Pure rules from the partner guide. The UI and the tests both use these,
 * so the readiness and retry behavior stay in one place.
 */

/** The SDK wants the coordinator origin. Partner routes are always under /api/shieldtx. */
export function coordinatorRoot(apiUrl: string): string {
  return apiUrl.trim().replace(/\/+$/, "").replace(/\/api\/shieldtx$/, "");
}

export type WalletReadiness = {
  relay: boolean;
  status: string;
  revocationState: string;
};

/** A wallet can fund or relay a trade only while it is spare and still active. */
export function isUsableWallet(wallet: WalletReadiness, relay: boolean): boolean {
  return wallet.relay === relay && wallet.status === "available" && wallet.revocationState === "active";
}

/** An open needs one position wallet and one relay wallet. */
export function tradingWalletsReady(wallets: readonly WalletReadiness[]): boolean {
  return wallets.some((wallet) => isUsableWallet(wallet, false)) && wallets.some((wallet) => isUsableWallet(wallet, true));
}

/**
 * Retries must reuse the id created for the first attempt.
 * A new id is a new order or a new close, which can double-submit.
 */
export function stableId(store: Map<string, string>, key: string): string {
  const existing = store.get(key);
  if (existing) return existing;
  const created = crypto.randomUUID();
  store.set(key, created);
  return created;
}

export function shortId(value: string): string {
  if (value.length <= 14) return value;
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}
