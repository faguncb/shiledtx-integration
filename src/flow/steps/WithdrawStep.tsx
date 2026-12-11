"use client";

import { ShieldTxApiError, type Withdrawal } from "@avail-project/shieldtx-sdk";
import { useEffect, useState } from "react";
import { formatUnits } from "viem";
import { shortId } from "../../shieldtx/guide";
import { useDesk } from "../desk";
import { Step } from "./Step";

const phaseLabel: Record<Withdrawal["phase"], string> = {
  enqueued: "Queued for proving",
  proved: "Proved, waiting for the Arbitrum batch",
  claimable: "Ready to claim",
  claimed: "Claimed",
};

export function WithdrawStep() {
  const { busy, run, shield, wallets } = useDesk();
  const { client, connected, unshield, authorizeWithdrawals, withdrawalToken, clearWithdrawalToken } = shield;
  const [amount, setAmount] = useState("10");
  const [recipient, setRecipient] = useState("");
  const [rows, setRows] = useState<Withdrawal[] | null>(null);
  const [historyError, setHistoryError] = useState("");
  const wallet = wallets[0];
  const destination = recipient || wallet?.address || "";

  useEffect(() => {
    setRows(null);
    setHistoryError("");
    if (!client || !withdrawalToken) return;
    let cancelled = false;
    let reading = false;
    const poll = async () => {
      if (reading) return;
      reading = true;
      try {
        const list = await client.withdrawals(withdrawalToken);
        if (!cancelled) {
          setRows(list);
          setHistoryError("");
        }
      } catch (error) {
        if (cancelled) return;
        if (error instanceof ShieldTxApiError && error.code === "READ_TOKEN_REJECTED") {
          clearWithdrawalToken();
          setHistoryError("Withdrawal access expired. Allow it again to see progress.");
        } else {
          setHistoryError(error instanceof Error ? error.message : "Withdrawals are unavailable");
        }
      } finally {
        reading = false;
      }
    };
    void poll();
    const timer = setInterval(() => void poll(), 15_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [client, withdrawalToken]);

  return (
    <Step
      n="7"
      title="Withdraw to a wallet"
      why="Unshield is signed in the ShieldTX window. Funds become claimable on Arbitrum after the next proven batch. Claim sends them from the vault to the recipient."
    >
      <div className="row">
        <label>
          Amount (USDC)
          <input value={amount} inputMode="decimal" onChange={(event) => setAmount(event.target.value)} />
        </label>
        <label>
          Arbitrum recipient
          <input
            value={destination}
            spellCheck={false}
            placeholder="0x…"
            onChange={(event) => setRecipient(event.target.value.trim())}
          />
        </label>
        <button
          type="button"
          disabled={!connected || !destination || busy}
          onClick={() => void run(() => unshield(amount, destination), "Withdrawal signed. It becomes claimable after the next proven batch.")}
        >
          Unshield
        </button>
        <button
          type="button"
          disabled={!connected || busy}
          onClick={() => void run(authorizeWithdrawals, "Withdrawal history unlocked.")}
        >
          Show withdrawals
        </button>
      </div>
      {historyError && <p className="hint">{historyError}</p>}
      {!withdrawalToken && <p className="hint">History needs one approval in the ShieldTX window. Show withdrawals opens it.</p>}
      {rows && rows.length === 0 && <p className="hint">No withdrawals yet.</p>}
      {rows && rows.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Withdrawal</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((withdrawal) => (
              <tr key={withdrawal.id}>
                <td>
                  {formatUnits(BigInt(withdrawal.amount), 6)} USDC
                  <small>
                    to {shortId(withdrawal.recipient)} · {shortId(withdrawal.id)}
                  </small>
                </td>
                <td>{phaseLabel[withdrawal.phase]}</td>
                <td>
                  {withdrawal.phase === "claimable" && client && wallet ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          const tx = await client.claim(withdrawal, {
                            address: wallet.address,
                            switchChain: async (chainId) => {
                              await wallet.switchChain(chainId);
                            },
                            getEthereumProvider: async () => {
                              const provider = await wallet.getEthereumProvider();
                              if (!provider || typeof provider !== "object" || typeof (provider as { request?: unknown }).request !== "function") {
                                throw new Error("This wallet cannot send the claim");
                              }
                              return provider as Awaited<ReturnType<typeof wallet.getEthereumProvider>>;
                            },
                          });
                          return tx;
                        }, "Claimed on Arbitrum.")
                      }
                    >
                      Claim
                    </button>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Step>
  );
}
