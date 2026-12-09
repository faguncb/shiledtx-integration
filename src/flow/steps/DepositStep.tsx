"use client";

import type { EthereumWallet } from "@shieldtx/sdk";
import { useState } from "react";
import { shortId } from "../../shieldtx/guide";
import { useDesk } from "../desk";
import { Step } from "./Step";

export function DepositStep() {
  const { authenticated, busy, connectWallet, wallets, walletsReady, run, shield, poll } = useDesk();
  const [amount, setAmount] = useState("10");
  const [selected, setSelected] = useState("");
  const wallet = wallets.find((item) => item.address === selected) ?? wallets[0];
  const executionEnabled = poll.config?.executionEnabled === true;
  const client = shield.client;

  return (
    <Step
      n="4"
      title="Deposit USDC"
      why="The helper switches to the coordinator's Arbitrum chain, approves USDC, and deposits from your funding wallet. A confirmed transaction still has to be indexed before the balance is spendable."
    >
      <div className="row">
        <label>
          Amount (USDC)
          <input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" />
        </label>
        <label>
          Funding wallet
          <select value={wallet?.address ?? ""} onChange={(event) => setSelected(event.target.value)}>
            {wallets.length === 0 && <option value="">No wallet yet</option>}
            {wallets.map((item) => (
              <option key={item.address} value={item.address}>
                {shortId(item.address)}
              </option>
            ))}
          </select>
        </label>
        <button
          disabled={!client || !shield.connected || !executionEnabled || !wallet || busy}
          onClick={() => {
            if (!client || !wallet) return;
            void run(
              () => client.deposit(amount, asFundingWallet(wallet)),
              "Deposit confirmed. The spendable balance updates after indexing.",
            );
          }}
        >
          Deposit
        </button>
        <button disabled={!authenticated || !walletsReady || busy || Boolean(wallet)} onClick={() => connectWallet()}>
          {!walletsReady ? "Checking wallets…" : wallet ? "Wallet connected" : "Connect a wallet"}
        </button>
      </div>
      {poll.config && !executionEnabled && (
        <p className="hint">Deposits stay off until this coordinator enables trading.</p>
      )}
      <p className="hint">Use a decimal string with at most six places, such as 10 or 10.50.</p>
    </Step>
  );
}

function asFundingWallet(wallet: {
  address: string;
  switchChain: (chainId: number) => Promise<unknown>;
  getEthereumProvider: () => Promise<unknown>;
}): EthereumWallet {
  return {
    address: wallet.address,
    switchChain: async (chainId) => {
      await wallet.switchChain(chainId);
    },
    getEthereumProvider: async () => {
      const provider = await wallet.getEthereumProvider();
      if (!provider || typeof provider !== "object" || !("request" in provider) || typeof provider.request !== "function") {
        throw new Error("This wallet cannot send the deposit transaction");
      }
      return provider as EthereumWallet extends { getEthereumProvider: () => Promise<infer Provider> } ? Provider : never;
    },
  };
}
