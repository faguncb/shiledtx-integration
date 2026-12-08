"use client";

import { isUsableWallet, shortId, tradingWalletsReady } from "../../shieldtx/guide";
import { useDesk } from "../desk";
import { Step } from "./Step";

export function SetupStep() {
  const { shield, poll } = useDesk();
  const wallets = poll.account?.wallets ?? [];
  const positionReady = wallets.some((wallet) => isUsableWallet(wallet, false));
  const relayReady = wallets.some((wallet) => isUsableWallet(wallet, true));
  const checks = [
    ["ShieldTX account linked", shield.connected],
    ["Wallet setup finished", shield.setupReady],
    ["Active position wallet", positionReady],
    ["Active relay wallet", relayReady],
  ] as const;

  return (
    <Step
      n="3"
      title="Wait for wallets"
      why="Setup moves no funds and needs no second approval. This page rechecks the account every five seconds until a position wallet and a relay wallet are both active."
    >
      <ul className="checks">
        {checks.map(([label, done]) => (
          <li key={label}>
            <span className={done ? "mark done" : "mark"}>{done ? "Ready" : "Waiting"}</span>
            {label}
          </li>
        ))}
      </ul>
      {shield.connected && !tradingWalletsReady(wallets) && (
        <p className="hint">Wallet creation continues in the background. Leave this page open.</p>
      )}
      {poll.account?.refillCapReached && (
        <p className="hint">Wallet capacity is reached. Contact ShieldTX if a new position cannot open.</p>
      )}
      {wallets.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Wallet</th>
              <th>Role</th>
              <th>Status</th>
              <th>Revocation</th>
            </tr>
          </thead>
          <tbody>
            {wallets.map((wallet) => (
              <tr key={wallet.address}>
                <td title={wallet.address}>{shortId(wallet.address)}</td>
                <td>{wallet.relay ? "Relay" : "Position"}</td>
                <td>{wallet.status}</td>
                <td>{wallet.revocationState}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Step>
  );
}
