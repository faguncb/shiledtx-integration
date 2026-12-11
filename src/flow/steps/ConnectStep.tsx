"use client";

import { shieldTxApiUrl } from "../../config";
import { useDesk } from "../desk";
import { Step } from "./Step";

export function ConnectStep() {
  const { authenticated, busy, run, shield, poll } = useDesk();
  const { connect, disconnect, connected, canConnect, renewReadSession } = shield;

  return (
    <Step
      n="2"
      title="Connect ShieldTX"
      why="Call connect() from this click. The SDK opens the ShieldTX window, the user approves the link, and the hook then creates policies and empty wallets by itself."
    >
      <div className="row">
        <button
          type="button"
          className="primary"
          disabled={busy}
          onClick={() => {
            if (!authenticated) {
              void run(async () => {
                throw new Error("Sign in before connecting ShieldTX.");
              }, "");
              return;
            }
            // Pass connect itself so window.open runs in this click, before any await.
            void run(
              connected ? disconnect : connect,
              connected
                ? "Disconnected. New setup, wallet replenishment, new trades, and balance reads are stopped. Close, trade changes, and reshield stay available."
                : "Connected. ShieldTX is creating the policy, recipient sets, and empty trading wallets.",
            );
          }}
        >
          {connected ? "Disconnect ShieldTX" : "Connect ShieldTX"}
        </button>
        {poll.sessionExpired && (
          <button
            type="button"
            disabled={!connected || busy}
            onClick={() =>
              void run(async () => {
                const value = await renewReadSession();
                poll.setBalance(value);
                poll.setBalanceError("");
                poll.setSessionExpired(false);
              }, "Balance reads resumed.")
            }
          >
            Refresh ShieldTX session
          </button>
        )}
      </div>
      {!authenticated && <p className="hint">Sign in first. The coordinator needs your Privy user id.</p>}
      {authenticated && !connected && !canConnect && (
        <p className="hint">
          Waiting for {shieldTxApiUrl} to return the ShieldTX login address. Connect opens that window as soon as it arrives.
        </p>
      )}
      {poll.sessionExpired && (
        <p className="hint">A balance read needs a new session. Refresh opens the ShieldTX window. Ordinary balance polling does not.</p>
      )}
    </Step>
  );
}
