"use client";

import { useDesk } from "../desk";
import { Step } from "./Step";

export function ConnectStep() {
  const { authenticated, busy, run, shield, poll } = useDesk();
  const { connect, disconnect, connected, canConnect, renewReadSession, error } = shield;

  return (
    <Step
      n="2"
      title="Connect ShieldTX"
      why="The hosted window verifies both logins and saves the link. Connect, disconnect, and session renewal start from a click so the browser can open that window."
    >
      <div className="row">
        <button
          className="primary"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              if (!authenticated) throw new Error("Sign in before connecting ShieldTX.");
              if (!connected && !canConnect) {
                throw new Error(error || "The coordinator has not shared the ShieldTX login address yet.");
              }
              await (connected ? disconnect() : connect());
            }, connected
              ? "Disconnected. New setup and new trades are blocked. Accepted trades can still be closed."
              : "Connected. ShieldTX is creating policies, recipient sets, and empty trading wallets.")
          }
        >
          {connected ? "Disconnect ShieldTX" : "Connect ShieldTX"}
        </button>
        {poll.sessionExpired && (
          <button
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
        <p className="hint">Connect will open the ShieldTX window once the coordinator shares its login address.</p>
      )}
      {poll.sessionExpired && (
        <p className="hint">The balance session expired. Balance polling stays on this page; renewal opens the ShieldTX window.</p>
      )}
    </Step>
  );
}
