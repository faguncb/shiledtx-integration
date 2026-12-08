"use client";

import { PrivyProvider } from "@privy-io/react-auth";
import { arbitrum, arbitrumSepolia } from "viem/chains";
import { isConfigured, privyAppId } from "./config";
import { TradingDesk } from "./flow/TradingDesk";

/** Privy wraps the whole desk. ShieldTX login happens later, in its own window. */
export function App() {
  if (!isConfigured) return <MissingConfig />;
  return (
    <PrivyProvider
      appId={privyAppId}
      config={{
        loginMethods: ["email", "wallet"],
        appearance: { theme: "light", accentColor: "#0f6e56" },
        supportedChains: [arbitrumSepolia, arbitrum],
        defaultChain: arbitrumSepolia,
        embeddedWallets: { ethereum: { createOnLogin: "all-users" } },
      }}
    >
      <TradingDesk />
    </PrivyProvider>
  );
}

function MissingConfig() {
  return (
    <main className="page">
      <p className="eyebrow">ShieldTX partner integration</p>
      <h1>Add your public configuration</h1>
      <p>Copy <code>.env.example</code> to <code>.env.local</code>, then restart the dev server.</p>
      <ol className="setup-list">
        <li>
          <code>NEXT_PUBLIC_PRIVY_APP_ID</code> — the Privy app your users already sign in with.
        </li>
        <li>
          <code>NEXT_PUBLIC_SHIELDTX_API_URL</code> — the coordinator URL ShieldTX gave you.
        </li>
      </ol>
      <h2>Register these with ShieldTX before the first login</h2>
      <ul className="setup-list">
        <li>Your public Privy app ID.</li>
        <li>Your ES256 token-verification public key.</li>
        <li>Each frontend origin, including the scheme and the development port. Locally that is http://localhost:3000.</li>
      </ul>
      <p className="hint">Your Privy app secret and authorization private keys stay on your infrastructure. This frontend never sees them.</p>
    </main>
  );
}
